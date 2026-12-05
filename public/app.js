const state = {
  user: null,
  localIp: "",
  network: "",
  devices: [],
  selectedIp: null,
  accessActions: {},
  accessMode: null,
  scanning: false,
  scanned: 0,
  total: 254,
  systemStatus: "READY",
};

const elements = {
  loading: document.querySelector("#loading-screen"),
  header: document.querySelector("#app-header"),
  signedInUser: document.querySelector("#signed-in-user"),
  clock: document.querySelector("#clock"),
  authScreen: document.querySelector("#auth-screen"),
  authKicker: document.querySelector("#auth-kicker"),
  authTitle: document.querySelector("#auth-title"),
  authDescription: document.querySelector("#auth-description"),
  authError: document.querySelector("#auth-error"),
  loginForm: document.querySelector("#login-form"),
  loginButton: document.querySelector("#login-button"),
  signupForm: document.querySelector("#signup-form"),
  signupButton: document.querySelector("#signup-button"),
  setupForm: document.querySelector("#setup-form"),
  setupButton: document.querySelector("#setup-button"),
  loginPrompt: document.querySelector("#login-prompt"),
  signupPrompt: document.querySelector("#signup-prompt"),
  showSignupButton: document.querySelector("#show-signup"),
  showLoginButton: document.querySelector("#show-login"),
  dashboard: document.querySelector("#dashboard-page"),
  adminView: document.querySelector("#admin-view"),
  userView: document.querySelector("#user-view"),
  roleLabel: document.querySelector("#role-label"),
  logoutButton: document.querySelector("#logout-button"),
  localIp: document.querySelector("#local-ip"),
  network: document.querySelector("#network-range"),
  deviceCount: document.querySelector("#device-count"),
  systemStatus: document.querySelector("#system-status"),
  mapStage: document.querySelector("#map-stage"),
  subnetMap: document.querySelector("#subnet-map"),
  scanMeter: document.querySelector("#scan-meter"),
  scanProgress: document.querySelector("#scan-progress"),
  scanProgressText: document.querySelector("#scan-progress-text"),
  listCount: document.querySelector("#list-count"),
  deviceList: document.querySelector("#device-list"),
  deviceFilter: document.querySelector("#device-filter"),
  clearFilter: document.querySelector("#clear-filter"),
  reportTitle: document.querySelector("#report-title"),
  reportText: document.querySelector("#report-text"),
  statusMessage: document.querySelector("#status-message"),
  scanButton: document.querySelector("#scan-button"),
  testButton: document.querySelector("#test-button"),
  exportButton: document.querySelector("#export-button"),
  blockButton: document.querySelector("#block-button"),
  disconnectButton: document.querySelector("#disconnect-button"),
  unblockButton: document.querySelector("#unblock-button"),
  accessModeLabel: document.querySelector("#access-mode-label"),
  accessNote: document.querySelector("#access-note"),
  userLocalIp: document.querySelector("#user-local-ip"),
  userNetwork: document.querySelector("#user-network-range"),
  userStatus: document.querySelector("#user-connection-status"),
  userReport: document.querySelector("#user-report"),
  userTestButton: document.querySelector("#user-test-button"),
  createAccountForm: document.querySelector("#create-account-form"),
  accountMessage: document.querySelector("#account-message"),
  accountCount: document.querySelector("#account-count"),
  accountList: document.querySelector("#account-list"),
};

function updateClock() {
  elements.clock.textContent = new Date().toLocaleTimeString([], { hour12: false });
}

function setStatus(message) {
  elements.statusMessage.textContent = message;
}

function setAuthError(message = "") {
  elements.authError.textContent = message;
  elements.authError.hidden = !message;
}

async function api(path, options = {}) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body;
}

function jsonOptions(body) {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

function showAuth(mode, message = "") {
  elements.header.hidden = true;
  elements.dashboard.hidden = true;
  elements.authScreen.hidden = false;
  elements.loginForm.hidden = mode !== "login";
  elements.signupForm.hidden = mode !== "signup";
  elements.setupForm.hidden = mode !== "setup";
  elements.loginPrompt.hidden = mode !== "login";
  elements.signupPrompt.hidden = mode !== "signup";
  elements.authKicker.textContent = mode === "setup"
    ? "FIRST-TIME SETUP"
    : mode === "signup"
      ? "USER SIGN UP"
      : "ACCOUNT ACCESS";
  elements.authTitle.textContent = mode === "setup"
    ? "Create your admin."
    : mode === "signup"
      ? "Create your account."
      : "Sign in.";
  elements.authDescription.textContent = mode === "setup"
    ? "Set up the administrator account to get started."
    : mode === "signup"
      ? "Create a user account to check your connection."
      : "Choose your account type to continue.";
  setAuthError(message);
}

function renderNetworkInfo() {
  elements.localIp.textContent = state.localIp || "Unavailable";
  elements.network.textContent = state.network || "Unavailable";
  elements.deviceCount.textContent = String(state.devices.length);
  elements.systemStatus.textContent = state.systemStatus;
  elements.scanMeter.hidden = !state.scanning && state.scanned === 0;
  elements.scanProgress.max = state.total;
  elements.scanProgress.value = state.scanned;
  elements.scanProgress.setAttribute("aria-valuemax", String(state.total));
  elements.scanProgress.setAttribute("aria-valuenow", String(state.scanned));
  elements.scanProgressText.textContent = `${state.scanned} of ${state.total}`;
  elements.mapStage.classList.toggle("scanning", state.scanning);
  elements.userLocalIp.textContent = state.localIp || "Unavailable";
  elements.userNetwork.textContent = state.network || "Unavailable";
  elements.userTestButton.disabled = !state.localIp || state.localIp === "127.0.0.1";
}

async function loadNetwork() {
  const network = await api("/api/network");
  state.localIp = network.localIp;
  state.network = network.network;
  renderNetworkInfo();
  renderDevices();
}

function accessEnforcementText(action) {
  return action.enforcement === "router" ? "router/AP" : "host firewall fallback";
}

function formatAccessAction(action) {
  if (!action) return "—";
  const enforcement = action.enforcement === "router" ? "ROUTER" : "FALLBACK";
  return `${action.effectiveAction.toUpperCase()} · ${enforcement}`;
}

function renderAccessMode() {
  const mode = state.accessMode;
  if (!mode) {
    elements.accessModeLabel.textContent = "ACCESS CONTROL";
    elements.accessNote.textContent = "Checking the router/AP controller and firewall fallback...";
    return;
  }
  if (mode.error) {
    elements.accessModeLabel.textContent = "UNAVAILABLE";
    elements.accessNote.textContent = `Access control is unavailable: ${mode.error}`;
    return;
  }
  const router = mode.router.configured ? mode.router.label : (mode.router.error || "not configured");
  const fallback = mode.fallback.available ? mode.fallback.label : "unavailable";
  elements.accessModeLabel.textContent = mode.router.configured ? "ROUTER/AP" : "FALLBACK";
  elements.accessNote.textContent =
    `Primary: ${router}. Fallback: ${fallback}. ` +
    "Fallback blocks traffic between this computer and the selected device only.";
}

async function loadAccess() {
  try {
    const result = await api("/api/access");
    state.accessMode = result.mode;
    state.accessActions = Object.fromEntries(result.actions.map((action) => [action.ip, action]));
  } catch (error) {
    state.accessMode = { error: error.message };
    state.accessActions = {};
  }
  renderAccessMode();
  renderDevices();
  renderSelectedDevice();
}

async function enterDashboard(user) {
  state.user = user;
  elements.authScreen.hidden = true;
  elements.header.hidden = false;
  elements.dashboard.hidden = false;
  elements.adminView.hidden = user.role !== "admin";
  elements.userView.hidden = user.role !== "user";
  elements.roleLabel.textContent = user.role === "admin" ? "ADMIN" : "USER";
  elements.signedInUser.textContent = user.username.toUpperCase();
  setStatus(user.role === "admin" ? "Admin account ready. Scan to discover local devices." : "User account ready. Test this computer’s connection.");

  try {
    await loadNetwork();
  } catch (error) {
    state.systemStatus = "ERROR";
    elements.userStatus.textContent = "ERROR";
    renderNetworkInfo();
    setStatus(error.message);
  }
  if (user.role === "admin") {
    await Promise.all([loadAccess(), loadAccounts()]);
  }
}

function renderDevices() {
  elements.deviceList.replaceChildren();
  const query = elements.deviceFilter.value.trim().toLowerCase();
  const visibleDevices = state.devices.filter((device) =>
    `${device.hostname} ${device.ip} ${device.status}`.toLowerCase().includes(query)
  );
  elements.clearFilter.hidden = !query;
  elements.listCount.textContent = visibleDevices.length === state.devices.length
    ? `${state.devices.length} FOUND`
    : `${visibleDevices.length} SHOWN OF ${state.devices.length} FOUND`;
  if (!visibleDevices.length) {
    const row = document.createElement("tr");
    row.className = "empty-row";
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.textContent = state.devices.length
      ? "No devices match that filter."
      : state.scanning
        ? "Scanning local addresses. Responding devices will appear here."
        : "Start a local network scan to list responding devices.";
    row.append(cell);
    elements.deviceList.append(row);
  } else {
    for (const device of visibleDevices) {
      const row = document.createElement("tr");
      row.className = `device-row${state.selectedIp === device.ip ? " selected" : ""}`;
      row.tabIndex = 0;
      row.setAttribute("aria-label", `${device.hostname}, ${device.ip}`);
      const accessAction = state.accessActions[device.ip];
      const values = [
        device.status,
        device.hostname,
        device.ip,
        device.latency === null ? "—" : `${device.latency.toFixed(1)} ms`,
        `${device.loss}%`,
        formatAccessAction(accessAction),
      ];
      values.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        if (index === 0) cell.className = "device-status";
        if (index === 5 && accessAction) cell.className = "access-state";
        row.append(cell);
      });
      const selectDevice = () => {
        state.selectedIp = device.ip;
        renderDevices();
        renderSelectedDevice();
      };
      row.addEventListener("click", selectDevice);
      row.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectDevice();
        }
      });
      elements.deviceList.append(row);
    }
  }
  renderSubnetMap();
}

function renderSubnetMap() {
  elements.subnetMap.replaceChildren();
  const addressPrefix = state.localIp.split(".").slice(0, 3).join(".");
  const devicesByIp = new Map(state.devices.map((device) => [device.ip, device]));

  for (let host = 1; host <= 254; host += 1) {
    const ip = `${addressPrefix}.${host}`;
    const device = devicesByIp.get(ip);
    if (device) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `map-cell map-cell-active${state.selectedIp === ip ? " map-cell-selected" : ""}`;
      tile.title = `${ip} · ${device.hostname}`;
      tile.setAttribute("aria-label", `Select ${device.hostname} at ${ip}`);
      tile.addEventListener("click", () => selectDevice(ip, true));
      elements.subnetMap.append(tile);
    } else {
      const tile = document.createElement("span");
      tile.className = "map-cell";
      tile.setAttribute("aria-hidden", "true");
      elements.subnetMap.append(tile);
    }
  }
}

function selectDevice(ip, scrollToDetails = false) {
  state.selectedIp = ip;
  renderDevices();
  renderSelectedDevice();
  if (scrollToDetails) {
    document.querySelector("#selected-panel").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function renderSelectedDevice() {
  const device = state.devices.find((item) => item.ip === state.selectedIp);
  const accessAction = device ? state.accessActions[device.ip] : null;
  elements.testButton.disabled = !device || state.scanning;
  elements.blockButton.disabled = !device || state.scanning;
  elements.disconnectButton.disabled = !device || state.scanning;
  elements.unblockButton.disabled = !device || state.scanning || !accessAction;
  elements.exportButton.disabled = state.devices.length === 0 || state.scanning;
  if (!device) {
    elements.reportTitle.textContent = "No device selected";
    elements.reportText.textContent = "Select a discovered device to review its connection details.";
    return;
  }

  const latency = device.latency === null ? "Unavailable" : `${device.latency.toFixed(1)} ms`;
  const recommendation = device.latency !== null && device.latency < 100
    ? "Connection looks healthy."
    : "Review this host for weak connectivity.";
  const accessText = accessAction
    ? `${accessAction.effectiveAction.toUpperCase()} via ${accessEnforcementText(accessAction)}`
    : "No action recorded";
  elements.reportTitle.textContent = `${device.hostname} at ${device.ip}`;
  elements.reportText.textContent =
    `OBSERVED STATUS   ${device.status}\n` +
    `HOSTNAME          ${device.hostname}\n` +
    `IP ADDRESS        ${device.ip}\n` +
    `AVERAGE LATENCY   ${latency}\n` +
    `PACKET LOSS       ${device.loss}%\n` +
    `ACCESS CONTROL    ${accessText}\n\n` +
    `RECOMMENDATION\n${recommendation}`;
}

async function startScan() {
  if (state.scanning) return;
  state.scanning = true;
  state.devices = [];
  state.selectedIp = null;
  elements.deviceFilter.value = "";
  state.scanned = 0;
  state.systemStatus = "SCANNING";
  elements.scanButton.disabled = true;
  elements.scanButton.innerHTML = '<span class="button-icon" aria-hidden="true">▦</span> SCANNING...';
  renderNetworkInfo();
  renderDevices();
  renderSelectedDevice();
  setStatus(`Scanning ${state.network}. This can take a moment...`);
  try {
    await api("/api/scan", { method: "POST" });
    let result;
    do {
      await new Promise((resolve) => window.setTimeout(resolve, 500));
      result = await api("/api/scan/status");
      state.devices = result.devices;
      state.scanned = result.scanned;
      if (!state.selectedIp && state.devices.length) state.selectedIp = state.devices[0].ip;
      renderNetworkInfo();
      renderDevices();
      renderSelectedDevice();
      if (result.error) throw new Error(result.error);
      setStatus(result.running
        ? `Scanning ${result.scanned}/${result.total} addresses. ${state.devices.length} device(s) found...`
        : `Scan complete. ${state.devices.length} active device(s) found.`);
    } while (result.running);
    state.systemStatus = "ONLINE";
  } catch (error) {
    state.systemStatus = "ERROR";
    setStatus(error.message);
  } finally {
    state.scanning = false;
    elements.scanButton.disabled = false;
    elements.scanButton.innerHTML = '<span class="button-icon" aria-hidden="true">▦</span> SCAN NETWORK <span aria-hidden="true">→</span>';
    renderNetworkInfo();
    renderSelectedDevice();
  }
}

async function testHost(address, onSuccess, description) {
  try {
    const result = await api("/api/test", jsonOptions({ ip: address }));
    onSuccess(result);
    setStatus(`${description} complete.`);
  } catch (error) {
    setStatus(error.message);
  }
}

async function testSelected() {
  const device = state.devices.find((item) => item.ip === state.selectedIp);
  if (!device) return;
  elements.testButton.disabled = true;
  setStatus(`Running four connectivity tests for ${device.ip}...`);
  await testHost(device.ip, (result) => {
    device.status = result.reachable ? "ONLINE" : "OFFLINE";
    device.latency = result.latency;
    device.loss = result.loss;
    renderDevices();
    renderSelectedDevice();
  }, `Connectivity test for ${device.ip}`);
  renderSelectedDevice();
}

async function performAccessAction(action) {
  const device = state.devices.find((item) => item.ip === state.selectedIp);
  if (!device) return;
  if (action !== "unblock") {
    const verb = action === "disconnect" ? "Disconnect" : "Block";
    const fallbackText = action === "disconnect"
      ? " If the router/AP cannot disconnect it, Linklet will block it from this computer instead."
      : "";
    if (!window.confirm(`${verb} ${device.hostname} (${device.ip})? Linklet will send a real access command.${fallbackText}`)) {
      return;
    }
  }

  elements.blockButton.disabled = true;
  elements.disconnectButton.disabled = true;
  elements.unblockButton.disabled = true;
  const label = action === "unblock" ? "Unblocking" : action === "disconnect" ? "Disconnecting" : "Blocking";
  setStatus(`${label} ${device.ip}...`);

  try {
    const result = await api("/api/access", jsonOptions({ ip: device.ip, action }));
    if (result.record) state.accessActions[device.ip] = result.record;
    else delete state.accessActions[device.ip];
    state.accessMode = result.mode || state.accessMode;
    const enforcement = accessEnforcementText(result.result);
    const fallbackNote = result.result.fallback ? " (fallback)" : "";
    setStatus(
      `${result.result.effectiveAction.toUpperCase()} ${device.ip} via ${enforcement}${fallbackNote}. ` +
      result.result.detail
    );
    renderAccessMode();
    renderDevices();
    renderSelectedDevice();
  } catch (error) {
    setStatus(error.message);
    renderSelectedDevice();
  }
}

function exportReport() {
  if (!state.devices.length) return;
  const report = {
    generated_at: new Date().toISOString(),
    local_ip: state.localIp,
    network_range: state.network,
    devices_detected: state.devices.length,
    devices: state.devices.map((device) => ({
      ...device,
      access_action: state.accessActions[device.ip] || null,
    })),
    access_control: state.accessMode && !state.accessMode.error
      ? {
        router_model: state.accessMode.router.model,
        router_label: state.accessMode.router.label,
        router_configured: state.accessMode.router.configured,
        fallback_label: state.accessMode.fallback.label,
        fallback_available: state.accessMode.fallback.available,
      }
      : null,
    security_recommendations: [
      "Keep the local firewall enabled.",
      "Use strong, unique passwords for network devices.",
      "Investigate unreachable hosts and unexpected devices.",
    ],
    note: "Admin access actions are enforced by the configured router/AP controller or by the local host firewall fallback.",
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `network-report-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  setStatus("Network report exported.");
}

async function testUserConnection() {
  if (!state.localIp) return;
  elements.userTestButton.disabled = true;
  elements.userStatus.textContent = "TESTING";
  elements.userReport.textContent = "Running four local connectivity tests...";
  setStatus(`Testing this computer at ${state.localIp}...`);
  await testHost(state.localIp, (result) => {
    elements.userStatus.textContent = result.reachable ? "ONLINE" : "OFFLINE";
    const latency = result.latency === null ? "Unavailable" : `${result.latency.toFixed(1)} ms`;
    elements.userReport.textContent =
      `Address: ${state.localIp}\n` +
      `Status: ${result.reachable ? "Responding" : "No ping response"}\n` +
      `Average latency: ${latency}\n` +
      `Packet loss: ${result.loss}%`;
  }, "Connection test");
  elements.userTestButton.disabled = false;
}

async function loadAccounts() {
  try {
    const result = await api("/api/users");
    elements.accountCount.textContent = `${result.accounts.length} ACCOUNT${result.accounts.length === 1 ? "" : "S"}`;
    elements.accountList.replaceChildren();
    for (const account of result.accounts) {
      const item = document.createElement("div");
      item.className = "account-item";
      const identity = document.createElement("div");
      identity.className = "account-identity";
      const username = document.createElement("strong");
      username.textContent = account.username;
      const created = document.createElement("small");
      created.textContent = `Created ${new Date(account.createdAt).toLocaleDateString()}`;
      identity.append(username, created);
      const role = document.createElement("span");
      role.className = `account-role account-role-${account.role}`;
      role.textContent = account.role.toUpperCase();
      item.append(identity, role);
      elements.accountList.append(item);
    }
  } catch (error) {
    elements.accountMessage.textContent = error.message;
    elements.accountMessage.classList.add("is-error");
  }
}

async function createAccount(event) {
  event.preventDefault();
  const form = new FormData(elements.createAccountForm);
  const submit = elements.createAccountForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  elements.accountMessage.classList.remove("is-error");
  elements.accountMessage.textContent = "";
  try {
    const result = await api("/api/users", jsonOptions({
      username: form.get("username"),
      password: form.get("password"),
      role: form.get("role"),
    }));
    elements.createAccountForm.reset();
    elements.accountMessage.textContent = `Account “${result.account.username}” created. Share its password securely.`;
    await loadAccounts();
  } catch (error) {
    elements.accountMessage.textContent = error.message;
    elements.accountMessage.classList.add("is-error");
  } finally {
    submit.disabled = false;
  }
}

async function submitLogin(event) {
  event.preventDefault();
  const form = new FormData(elements.loginForm);
  elements.loginButton.disabled = true;
  setAuthError();
  try {
    const result = await api("/api/auth/login", jsonOptions({
      username: form.get("username"),
      password: form.get("password"),
      role: form.get("role"),
    }));
    elements.loginForm.reset();
    await enterDashboard(result.user);
  } catch (error) {
    setAuthError(error.message);
  } finally {
    elements.loginButton.disabled = false;
  }
}

async function submitSignup(event) {
  event.preventDefault();
  const form = new FormData(elements.signupForm);
  const username = form.get("username");
  const password = form.get("password");
  if (password !== form.get("confirm")) {
    setAuthError("The passwords do not match.");
    return;
  }
  elements.signupButton.disabled = true;
  setAuthError();
  try {
    const result = await api("/api/auth/signup", jsonOptions({ username, password }));
    elements.signupForm.reset();
    await enterDashboard(result.user);
  } catch (error) {
    setAuthError(error.message);
  } finally {
    elements.signupButton.disabled = false;
  }
}

async function submitSetup(event) {
  event.preventDefault();
  const username = document.querySelector("#setup-username").value;
  const password = document.querySelector("#setup-password").value;
  const confirmation = document.querySelector("#setup-confirm").value;
  if (password !== confirmation) {
    setAuthError("The passwords do not match.");
    return;
  }
  elements.setupButton.disabled = true;
  setAuthError();
  try {
    const result = await api("/api/auth/setup", jsonOptions({ username, password }));
    elements.setupForm.reset();
    await enterDashboard(result.user);
  } catch (error) {
    setAuthError(error.message);
  } finally {
    elements.setupButton.disabled = false;
  }
}

async function signOut() {
  elements.logoutButton.disabled = true;
  try {
    await api("/api/auth/logout", { method: "POST" });
    state.user = null;
    state.devices = [];
    state.selectedIp = null;
    state.accessActions = {};
    state.accessMode = null;
    state.localIp = "";
    state.network = "";
    state.systemStatus = "READY";
    elements.deviceFilter.value = "";
    showAuth("login");
  } catch (error) {
    setStatus(error.message);
  } finally {
    elements.logoutButton.disabled = false;
  }
}

async function initialize() {
  updateClock();
  window.setInterval(updateClock, 1000);
  elements.loginForm.addEventListener("submit", submitLogin);
  elements.signupForm.addEventListener("submit", submitSignup);
  elements.setupForm.addEventListener("submit", submitSetup);
  elements.showSignupButton.addEventListener("click", () => {
    showAuth("signup");
    document.querySelector("#signup-username").focus();
  });
  elements.showLoginButton.addEventListener("click", () => {
    showAuth("login");
    document.querySelector("#login-username").focus();
  });
  elements.logoutButton.addEventListener("click", signOut);
  elements.scanButton.addEventListener("click", startScan);
  elements.testButton.addEventListener("click", testSelected);
  elements.exportButton.addEventListener("click", exportReport);
  elements.blockButton.addEventListener("click", () => performAccessAction("block"));
  elements.disconnectButton.addEventListener("click", () => performAccessAction("disconnect"));
  elements.unblockButton.addEventListener("click", () => performAccessAction("unblock"));
  elements.userTestButton.addEventListener("click", testUserConnection);
  elements.deviceFilter.addEventListener("input", renderDevices);
  elements.clearFilter.addEventListener("click", () => {
    elements.deviceFilter.value = "";
    renderDevices();
    elements.deviceFilter.focus();
  });
  elements.createAccountForm.addEventListener("submit", createAccount);

  const authStatus = api("/api/auth/status").then(
    (result) => ({ result }),
    (error) => ({ error }),
  );
  await new Promise((resolve) => window.setTimeout(resolve, 450));
  elements.loading.hidden = true;
  const status = await authStatus;
  if (status.error) {
    showAuth("login", status.error.message);
    return;
  }
  if (status.result.authenticated) await enterDashboard(status.result.user);
  else showAuth(status.result.initialized ? "login" : "setup");
}

initialize();
