const crypto = require("node:crypto");
const dns = require("node:dns").promises;
const dgram = require("node:dgram");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const { spawn } = require("node:child_process");
const path = require("node:path");

const PORT = Number(process.env.PORT) || 3000;
const HOST = "127.0.0.1";
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = process.env.LINKLET_DATA_DIR
  ? path.resolve(process.env.LINKLET_DATA_DIR)
  : path.join(__dirname, "data");
const ACCOUNTS_FILE = path.join(DATA_DIR, "accounts.json");
const SESSION_COOKIE = "linklet_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_PARALLEL_PINGS = 12;
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 60 * 1000;
const DUMMY_SALT = "linklet-login-check";

function fallbackLocalAddress() {
  const interfaces = os.networkInterfaces();
  const entries = Object.entries(interfaces);
  entries.sort(([first], [second]) => {
    const preferred = (name) => /wi-?fi|ethernet/i.test(name) ? 0 : 1;
    return preferred(first) - preferred(second);
  });
  for (const [, addresses] of entries) {
    for (const entry of addresses || []) {
      if (entry.family === "IPv4" && !entry.internal && !entry.address.startsWith("169.254.")) {
        return entry.address;
      }
    }
  }
  return "127.0.0.1";
}

function getLocalAddress() {
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    let settled = false;
    const timer = setTimeout(() => finish(null), 1500);

    function finish(address) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.removeAllListeners("error");
      try {
        socket.close();
      } catch {
        // The socket may not have connected before the timeout.
      }
      resolve(address || fallbackLocalAddress());
    }

    socket.once("error", () => finish(null));
    try {
      socket.connect(53, "1.1.1.1", () => finish(socket.address().address));
    } catch {
      finish(null);
    }
  });
}

async function getNetwork() {
  const localIp = await getLocalAddress();
  const octets = localIp.split(".");
  const network = localIp === "127.0.0.1" ? "Unavailable" : `${octets.slice(0, 3).join(".")}.0/24`;
  return { localIp, network };
}

function isLocalNetworkAddress(address, localIp) {
  const parts = address.split(".");
  return parts.length === 4 && parts.slice(0, 3).join(".") === localIp.split(".").slice(0, 3).join(".");
}

function pingHost(address, timeout = 1000) {
  const isWindows = process.platform === "win32";
  const args = isWindows
    ? ["-n", "1", "-w", String(timeout), address]
    : ["-c", "1", "-W", String(Math.max(1, Math.ceil(timeout / 1000))), address];

  return new Promise((resolve, reject) => {
    const child = spawn("ping", args, { windowsHide: true });
    let output = "";
    let settled = false;
    const timer = setTimeout(() => {
      child.kill();
      finish(new Error("Ping timed out"));
    }, timeout + 2000);

    function finish(error, result) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(result);
    }

    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.on("error", (error) => finish(error));
    child.on("close", (code) => {
      if (code !== 0) {
        finish(null, { reachable: false, latency: null });
        return;
      }
      const match = output.match(/(?:time[=<]\s*|<\s*)(\d+(?:[.,]\d+)?)\s*ms/i);
      const latency = match ? Number(match[1].replace(",", ".")) : null;
      finish(null, { reachable: true, latency });
    });
  });
}

async function hostnameFor(address) {
  try {
    const names = await Promise.race([
      dns.reverse(address),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Lookup timed out")), 1000)),
    ]);
    return names[0] || "Unknown host";
  } catch {
    return "Unknown host";
  }
}

async function scanNetwork(localIp, onProgress) {
  const [first, second, third] = localIp.split(".");
  const addresses = Array.from({ length: 254 }, (_, index) => `${first}.${second}.${third}.${index + 1}`);
  const found = [];
  let nextIndex = 0;
  let scanned = 0;
  let scanError = null;

  async function worker() {
    while (nextIndex < addresses.length && !scanError) {
      const address = addresses[nextIndex++];
      let result;
      try {
        result = await pingHost(address);
      } catch (error) {
        if (error.code === "ENOENT") {
          scanError = new Error("The system ping command could not be started.");
          break;
        }
        result = { reachable: false, latency: null };
      }
      let device = null;
      if (result.reachable) {
        device = {
          hostname: await hostnameFor(address),
          ip: address,
          latency: result.latency,
          loss: 0,
          status: "ONLINE",
        };
        found.push(device);
      }
      scanned += 1;
      onProgress(device, scanned);
    }
  }

  await Promise.all(Array.from({ length: MAX_PARALLEL_PINGS }, () => worker()));
  if (scanError) throw scanError;
  return found.sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(value));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    let settled = false;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      if (settled) return;
      body += chunk;
      if (body.length > 8192) {
        settled = true;
        reject(new Error("Request body is too large."));
        request.destroy();
      }
    });
    request.on("end", () => {
      if (settled) return;
      try {
        const parsed = body ? JSON.parse(body) : {};
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          const error = new Error("Request body must be a JSON object.");
          error.statusCode = 400;
          throw error;
        }
        resolve(parsed);
      } catch (error) {
        if (!error.statusCode) {
          error.message = "Request body must be valid JSON.";
          error.statusCode = 400;
        }
        reject(error);
      }
    });
    request.on("error", (error) => {
      if (!settled) reject(error);
    });
  });
}

async function readAccounts() {
  try {
    const content = await fsp.readFile(ACCOUNTS_FILE, "utf8");
    const accounts = JSON.parse(content);
    if (!Array.isArray(accounts)) throw new Error("Account storage has an invalid format.");
    return accounts;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeAccounts(accounts) {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  const temporaryFile = `${ACCOUNTS_FILE}.${process.pid}.tmp`;
  await fsp.writeFile(temporaryFile, JSON.stringify(accounts, null, 2), { encoding: "utf8", mode: 0o600 });
  await fsp.rename(temporaryFile, ACCOUNTS_FILE);
}

let accountQueue = Promise.resolve();

function updateAccounts(operation) {
  const result = accountQueue.then(operation);
  accountQueue = result.then(() => undefined, () => undefined);
  return result;
}

function derivePassword(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key.toString("hex"));
    });
  });
}

function validUsername(value) {
  return typeof value === "string" && /^[a-zA-Z0-9._-]{3,32}$/.test(value);
}

function normalizeUsername(value) {
  return value.toLowerCase();
}

function validNewPassword(value) {
  return typeof value === "string" && value.length >= 12 && value.length <= 128;
}

function validLoginPassword(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 128;
}

async function makeAccount(username, password, role) {
  const salt = crypto.randomBytes(16).toString("hex");
  return {
    username: normalizeUsername(username),
    role,
    salt,
    passwordHash: await derivePassword(password, salt),
    createdAt: new Date().toISOString(),
  };
}

function publicAccount(account) {
  return { username: account.username, role: account.role, createdAt: account.createdAt };
}

function cookiesFrom(request) {
  const header = request.headers.cookie || "";
  return Object.fromEntries(header.split(";").map((part) => {
    const separator = part.indexOf("=");
    return separator < 0
      ? ["", ""]
      : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }).filter(([name]) => name));
}

const sessions = new Map();

function getSession(request) {
  const token = cookiesFrom(request)[SESSION_COOKIE];
  const session = token && sessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return { token, ...session };
}

function createSession(response, request, account) {
  const previousToken = cookiesFrom(request)[SESSION_COOKIE];
  if (previousToken) sessions.delete(previousToken);
  for (const [token, session] of sessions) {
    if (session.expiresAt <= Date.now()) sessions.delete(token);
  }
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, {
    username: account.username,
    role: account.role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  const secure = request.socket.encrypted ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}${secure}`
  );
}

function clearSessionCookie(response) {
  response.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
}

function requireSession(request, response, role) {
  const session = getSession(request);
  if (!session) {
    sendJson(response, 401, { error: "Please sign in to continue." });
    return null;
  }
  if (role && session.role !== role) {
    sendJson(response, 403, { error: "This account does not have permission for that action." });
    return null;
  }
  return session;
}

function hasSameOrigin(request) {
  return request.headers.origin === `http://${HOST}:${PORT}`;
}

function usernameTaken(accounts, username) {
  const normalized = normalizeUsername(username);
  return accounts.some((account) => account.username === normalized);
}

const loginAttempts = new Map();

function loginLock(address) {
  const entry = loginAttempts.get(address);
  if (!entry || entry.lockedUntil <= Date.now()) return null;
  return Math.ceil((entry.lockedUntil - Date.now()) / 1000);
}

function registerFailedLogin(address) {
  const entry = loginAttempts.get(address) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    entry.count = 0;
    entry.lockedUntil = Date.now() + LOGIN_LOCK_MS;
  }
  loginAttempts.set(address, entry);
}

const assets = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
]);

let scanState = { running: false, scanned: 0, total: 254, devices: [], error: null };

async function handleRequest(request, response) {
  const url = new URL(request.url, `http://${HOST}:${PORT}`);
  const { pathname } = url;

  if (request.method === "GET" && pathname === "/api/auth/status") {
    const accounts = await readAccounts();
    const session = getSession(request);
    const account = session && accounts.find((item) => item.username === session.username);
    sendJson(response, 200, {
      initialized: accounts.length > 0,
      authenticated: Boolean(account),
      user: account ? publicAccount(account) : null,
    });
    return;
  }

  if (request.method === "POST" && pathname.startsWith("/api/")) {
    if (!hasSameOrigin(request)) {
      sendJson(response, 403, { error: "Request origin was not accepted." });
      return;
    }
  }

  if (request.method === "POST" && pathname === "/api/auth/setup") {
    const body = await readJson(request);
    if (!validUsername(body.username) || !validNewPassword(body.password)) {
      sendJson(response, 400, { error: "Use a 3–32 character username and a password of at least 12 characters." });
      return;
    }
    const account = await updateAccounts(async () => {
      const accounts = await readAccounts();
      if (accounts.length) return null;
      const admin = await makeAccount(body.username, body.password, "admin");
      await writeAccounts([admin]);
      return admin;
    });
    if (!account) {
      sendJson(response, 409, { error: "An administrator account has already been created. Please sign in." });
      return;
    }
    createSession(response, request, account);
    sendJson(response, 201, { user: publicAccount(account) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/auth/signup") {
    const body = await readJson(request);
    if (!validUsername(body.username) || !validNewPassword(body.password)) {
      sendJson(response, 400, { error: "Use a 3–32 character username and a password of at least 12 characters." });
      return;
    }
    const result = await updateAccounts(async () => {
      const accounts = await readAccounts();
      if (!accounts.some((account) => account.role === "admin")) {
        return { error: "Administrator setup must be completed before users can sign up." };
      }
      if (usernameTaken(accounts, body.username)) {
        return { error: "That username is already in use." };
      }
      const user = await makeAccount(body.username, body.password, "user");
      await writeAccounts([...accounts, user]);
      return { user };
    });
    if (result.error) {
      sendJson(response, 409, { error: result.error });
      return;
    }
    createSession(response, request, result.user);
    sendJson(response, 201, { user: publicAccount(result.user) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/auth/login") {
    const body = await readJson(request);
    if (!validUsername(body.username) || !validLoginPassword(body.password) || !["admin", "user"].includes(body.role)) {
      sendJson(response, 400, { error: "Enter a valid username, password, and account type." });
      return;
    }
    const address = request.socket.remoteAddress || "local";
    const waitSeconds = loginLock(address);
    if (waitSeconds) {
      sendJson(response, 429, { error: `Too many attempts. Try again in ${waitSeconds} seconds.` });
      return;
    }
    const accounts = await readAccounts();
    const account = accounts.find((item) => item.username === normalizeUsername(body.username));
    const passwordHash = await derivePassword(body.password, account ? account.salt : DUMMY_SALT);
    const expectedHash = account ? Buffer.from(account.passwordHash, "hex") : Buffer.alloc(0);
    const actualHash = Buffer.from(passwordHash, "hex");
    const passwordMatches = expectedHash.length === actualHash.length
      && crypto.timingSafeEqual(expectedHash, actualHash);
    if (!account || !passwordMatches || account.role !== body.role) {
      registerFailedLogin(address);
      sendJson(response, 401, { error: "The selected account type or credentials are incorrect." });
      return;
    }
    loginAttempts.delete(address);
    createSession(response, request, account);
    sendJson(response, 200, { user: publicAccount(account) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/auth/logout") {
    const session = getSession(request);
    if (session) sessions.delete(session.token);
    clearSessionCookie(response);
    sendJson(response, 200, { signedOut: true });
    return;
  }

  if (request.method === "GET" && pathname === "/api/users") {
    if (!requireSession(request, response, "admin")) return;
    const accounts = await readAccounts();
    sendJson(response, 200, { accounts: accounts.map(publicAccount) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/users") {
    if (!requireSession(request, response, "admin")) return;
    const body = await readJson(request);
    if (!validUsername(body.username) || !validNewPassword(body.password) || !["admin", "user"].includes(body.role)) {
      sendJson(response, 400, { error: "Use a valid username, a password of at least 12 characters, and an account type." });
      return;
    }
    const account = await updateAccounts(async () => {
      const accounts = await readAccounts();
      if (usernameTaken(accounts, body.username)) return null;
      const created = await makeAccount(body.username, body.password, body.role);
      await writeAccounts([...accounts, created]);
      return created;
    });
    if (!account) {
      sendJson(response, 409, { error: "That username is already in use." });
      return;
    }
    sendJson(response, 201, { account: publicAccount(account) });
    return;
  }

  if (request.method === "GET" && pathname === "/api/network") {
    if (!requireSession(request, response)) return;
    const { localIp, network } = await getNetwork();
    sendJson(response, 200, { localIp, network });
    return;
  }

  if (request.method === "POST" && pathname === "/api/scan") {
    if (!requireSession(request, response, "admin")) return;
    const { localIp, network } = await getNetwork();
    if (network === "Unavailable") {
      sendJson(response, 503, { error: "A local IPv4 network could not be determined." });
      return;
    }
    if (scanState.running) {
      sendJson(response, 409, { error: "A network scan is already running." });
      return;
    }
    scanState = { running: true, scanned: 0, total: 254, devices: [], error: null };
    const activeScan = scanState;
    scanNetwork(localIp, (device, scanned) => {
      activeScan.scanned = scanned;
      if (device) activeScan.devices.push(device);
    }).then((devices) => {
      activeScan.devices = devices;
      activeScan.running = false;
    }).catch((error) => {
      activeScan.error = `Network scan failed: ${error.message}`;
      activeScan.running = false;
    });
    sendJson(response, 202, { started: true });
    return;
  }

  if (request.method === "GET" && pathname === "/api/scan/status") {
    if (!requireSession(request, response, "admin")) return;
    const devices = scanState.devices.slice().sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));
    sendJson(response, 200, { ...scanState, devices });
    return;
  }

  if (request.method === "POST" && pathname === "/api/test") {
    const session = requireSession(request, response);
    if (!session) return;
    const { localIp } = await getNetwork();
    const body = await readJson(request);
    if (typeof body.ip !== "string" || !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(body.ip)) {
      sendJson(response, 400, { error: "Provide a valid local IPv4 address." });
      return;
    }
    const octets = body.ip.split(".").map(Number);
    if (octets.some((octet) => octet > 255) || !isLocalNetworkAddress(body.ip, localIp)) {
      sendJson(response, 400, { error: "Tests are limited to addresses on the local /24 network." });
      return;
    }
    if (session.role === "user" && body.ip !== localIp) {
      sendJson(response, 403, { error: "User accounts can test only this computer's connection." });
      return;
    }

    const results = [];
    for (let attempt = 0; attempt < 4; attempt += 1) {
      results.push(await pingHost(body.ip).catch(() => ({ reachable: false, latency: null })));
    }
    const latencies = results
      .filter((result) => result.reachable && result.latency !== null)
      .map((result) => result.latency);
    sendJson(response, 200, {
      reachable: results.some((result) => result.reachable),
      latency: latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : null,
      loss: Math.round((1 - latencies.length / results.length) * 100),
    });
    return;
  }

  const asset = assets.get(pathname);
  if (request.method === "GET" && asset) {
    response.writeHead(200, {
      "Content-Type": asset[1],
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
    });
    response.end(fs.readFileSync(path.join(PUBLIC_DIR, asset[0])));
    return;
  }

  sendJson(response, 404, { error: "Not found." });
}

const server = http.createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    console.error("Request failed:", error.message);
    if (response.headersSent) {
      response.destroy();
      return;
    }
    const statusCode = error.statusCode || 500;
    sendJson(response, statusCode, {
      error: statusCode < 500 ? error.message : "The server could not complete the request.",
    });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Linklet is running at http://${HOST}:${PORT}`);
});
