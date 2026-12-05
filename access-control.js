const { exec, execFile, execFileSync } = require("node:child_process");

const DEFAULT_TIMEOUT_MS = 5000;
const ARP_TIMEOUT_MS = 3000;
const MAX_DETAIL_LENGTH = 500;
const ACTIONS = new Set(["block", "unblock", "disconnect"]);

function positiveInteger(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

function commandExists(command) {
  const locator = process.platform === "win32" ? "where" : "which";
  try {
    execFileSync(locator, [command], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const iptablesAvailable = process.platform === "linux" && commandExists("iptables");

function runShell(command, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    exec(command, { timeout: timeoutMs, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const detail = String(stderr || stdout || error.message || "Command failed.").trim();
        reject(new Error(detail || `Command failed with exit code ${error.code ?? "unknown"}.`));
        return;
      }
      resolve(String(stdout || "").trim());
    });
  });
}

function runFile(file, args, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout: timeoutMs, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(String(stderr || stdout || error.message || "Command failed.").trim()));
        return;
      }
      resolve(String(stdout || "").trim());
    });
  });
}

function fillTokens(template, device) {
  return template
    .replaceAll("{ip}", device.ip)
    .replaceAll("{mac}", device.mac || "");
}

function normalizeMac(value) {
  const match = String(value || "").match(/\b[0-9a-f]{2}(?:[:-][0-9a-f]{2}){5}\b/i);
  return match ? match[0].replaceAll("-", ":").toLowerCase() : null;
}

async function resolveMacAddress(ip) {
  try {
    let output;
    if (process.platform === "win32") {
      output = await runFile("arp", ["-a", ip], ARP_TIMEOUT_MS);
    } else if (process.platform === "darwin") {
      output = await runFile("arp", ["-n", ip], ARP_TIMEOUT_MS);
    } else {
      output = await runFile("ip", ["neigh", "show", ip], ARP_TIMEOUT_MS);
    }
    const neighbor = output.match(/lladdr\s+([0-9a-f:]{17})/i);
    return neighbor ? neighbor[1].toLowerCase() : normalizeMac(output);
  } catch {
    return null;
  }
}

function loadRouterConfig(env = process.env) {
  const url = String(env.LINKLET_ROUTER_URL || "").trim();
  const requestedModel = String(env.LINKLET_ROUTER_MODEL || "").trim().toLowerCase();
  const commands = {
    block: String(env.LINKLET_ROUTER_BLOCK_COMMAND || "").trim(),
    unblock: String(env.LINKLET_ROUTER_UNBLOCK_COMMAND || "").trim(),
    disconnect: String(env.LINKLET_ROUTER_DISCONNECT_COMMAND || "").trim(),
  };
  const model = requestedModel || (url ? "http" : Object.values(commands).some(Boolean) ? "command" : "none");
  const config = {
    model,
    name: String(env.LINKLET_ROUTER_NAME || "").trim(),
    url,
    token: String(env.LINKLET_ROUTER_TOKEN || "").trim(),
    username: String(env.LINKLET_ROUTER_USERNAME || ""),
    password: String(env.LINKLET_ROUTER_PASSWORD || ""),
    paths: {
      block: String(env.LINKLET_ROUTER_BLOCK_PATH || "/linklet/block").trim(),
      unblock: String(env.LINKLET_ROUTER_UNBLOCK_PATH || "/linklet/unblock").trim(),
      disconnect: String(env.LINKLET_ROUTER_DISCONNECT_PATH || "/linklet/disconnect").trim(),
    },
    commands,
    timeoutMs: positiveInteger(env.LINKLET_ROUTER_TIMEOUT_MS, DEFAULT_TIMEOUT_MS),
    error: null,
  };

  if (!["none", "http", "command"].includes(model)) {
    config.error = `Unknown LINKLET_ROUTER_MODEL "${model}". Use "http" or "command".`;
  } else if (model === "http") {
    if (!url) {
      config.error = "LINKLET_ROUTER_URL is required for the HTTP router/AP adapter.";
    } else {
      try {
        new URL(url);
      } catch {
        config.error = "LINKLET_ROUTER_URL is not a valid URL.";
      }
    }
  }
  return config;
}

function loadFirewallConfig(env = process.env) {
  return {
    block: String(env.LINKLET_FIREWALL_BLOCK_COMMAND || "").trim(),
    unblock: String(env.LINKLET_FIREWALL_UNBLOCK_COMMAND || "").trim(),
  };
}

function routerConfigured(config) {
  if (config.error) return false;
  if (config.model === "http") return Boolean(config.url);
  if (config.model === "command") return Object.values(config.commands).some(Boolean);
  return false;
}

function routerLabel(config) {
  const prefix = config.name ? `${config.name} ` : "";
  if (config.model === "http") return `${prefix}HTTP router/AP API`;
  if (config.model === "command") return `${prefix}router/AP CLI`;
  return "Not configured";
}

function firewallSupported(config) {
  if (config.block || config.unblock) return Boolean(config.block && config.unblock);
  if (process.platform === "win32") return true;
  if (process.platform === "linux") return iptablesAvailable;
  return false;
}

function firewallLabel(config) {
  if (config.block || config.unblock) return "custom host firewall command";
  if (process.platform === "win32") return "Windows Firewall";
  if (process.platform === "linux") return iptablesAvailable ? "iptables" : "unavailable";
  return "unavailable";
}

function routerResultDetail(text, action) {
  if (!text) return `Router/AP accepted ${action}.`;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed.message === "string") return parsed.message.slice(0, MAX_DETAIL_LENGTH);
    if (parsed && typeof parsed.detail === "string") return parsed.detail.slice(0, MAX_DETAIL_LENGTH);
  } catch {
    // Plain-text responses are reported below.
  }
  return text.slice(0, MAX_DETAIL_LENGTH);
}

async function runHttpRouter(config, action, device) {
  if (!ACTIONS.has(action)) throw new Error(`Unsupported access action "${action}".`);
  const endpoint = new URL(config.paths[action], config.url);
  const headers = { "Content-Type": "application/json" };
  if (config.token) {
    headers.Authorization = `Bearer ${config.token}`;
  } else if (config.username) {
    headers.Authorization = `Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ action, ip: device.ip, mac: device.mac }),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`Router/AP API returned HTTP ${response.status}${text ? `: ${text.slice(0, MAX_DETAIL_LENGTH)}` : ""}.`);
    }
    return { detail: routerResultDetail(text, action) };
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`Router/AP API timed out after ${config.timeoutMs} ms.`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function runCommandRouter(config, action, device) {
  const command = config.commands[action];
  if (!command) throw new Error(`No router/AP command is configured for ${action}.`);
  const output = await runShell(fillTokens(command, device), config.timeoutMs);
  return { detail: output ? output.slice(0, MAX_DETAIL_LENGTH) : `Router/AP command for ${action} completed.` };
}

function runRouter(config, action, device) {
  if (!routerConfigured(config)) {
    throw new Error(config.error || "No router/AP controller is configured.");
  }
  return config.model === "http"
    ? runHttpRouter(config, action, device)
    : runCommandRouter(config, action, device);
}

function windowsRuleName(ip, direction) {
  return `Linklet ${ip} ${direction}`;
}

async function addWindowsRule(ip, direction) {
  const name = windowsRuleName(ip, direction);
  const dir = direction === "In" ? "in" : "out";
  await runShell(
    `netsh advfirewall firewall add rule name="${name}" dir=${dir} action=block remoteip=${ip} profile=any`,
  );
}

async function deleteWindowsRule(ip, direction) {
  const name = windowsRuleName(ip, direction);
  try {
    await runShell(`netsh advfirewall firewall delete rule name="${name}"`);
  } catch (error) {
    if (!/no rules match/i.test(error.message)) throw error;
  }
}

async function iptablesRuleExists(chain, flag, ip) {
  try {
    await runShell(`iptables -w -C ${chain} ${flag} ${ip} -j DROP`);
    return true;
  } catch (error) {
    if (/must be root|permission denied|operation not permitted|not permitted/i.test(error.message)) throw error;
    return false;
  }
}

async function addIptablesRules(ip) {
  const inputExists = await iptablesRuleExists("INPUT", "-s", ip);
  if (!inputExists) await runShell(`iptables -w -I INPUT 1 -s ${ip} -j DROP`);
  const outputExists = await iptablesRuleExists("OUTPUT", "-d", ip);
  if (!outputExists) await runShell(`iptables -w -I OUTPUT 1 -d ${ip} -j DROP`);
}

async function removeIptablesRules(ip) {
  if (await iptablesRuleExists("INPUT", "-s", ip)) {
    await runShell(`iptables -w -D INPUT -s ${ip} -j DROP`);
  }
  if (await iptablesRuleExists("OUTPUT", "-d", ip)) {
    await runShell(`iptables -w -D OUTPUT -d ${ip} -j DROP`);
  }
}

async function runFirewall(config, action, device) {
  const commandAction = action === "disconnect" ? "block" : action;
  const effectiveAction = commandAction === "block" ? "blocked" : "unblocked";
  const template = config[commandAction];
  if (template) {
    const output = await runShell(fillTokens(template, device));
    return {
      effectiveAction,
      detail: output
        ? output.slice(0, MAX_DETAIL_LENGTH)
        : `Host firewall command for ${commandAction} completed.`,
    };
  }

  if (process.platform === "win32") {
    if (commandAction === "block") {
      await addWindowsRule(device.ip, "In");
      await addWindowsRule(device.ip, "Out");
    } else {
      await deleteWindowsRule(device.ip, "In");
      await deleteWindowsRule(device.ip, "Out");
    }
    return {
      effectiveAction,
      detail: commandAction === "block"
        ? `Windows Firewall now blocks traffic between this computer and ${device.ip}.`
        : `Windows Firewall rules for ${device.ip} were removed.`,
    };
  }

  if (process.platform === "linux" && iptablesAvailable) {
    if (commandAction === "block") await addIptablesRules(device.ip);
    else await removeIptablesRules(device.ip);
    return {
      effectiveAction,
      detail: commandAction === "block"
        ? `iptables now blocks traffic between this computer and ${device.ip}.`
        : `iptables rules for ${device.ip} were removed.`,
    };
  }

  throw new Error("No host firewall fallback is available on this platform.");
}

function effectiveActionFor(action, usedFallback) {
  if (action === "unblock") return "unblocked";
  if (action === "disconnect") return usedFallback ? "blocked" : "disconnected";
  return "blocked";
}

function createAccessController(env = process.env) {
  const router = loadRouterConfig(env);
  const firewall = loadFirewallConfig(env);
  const routerReady = routerConfigured(router);
  const firewallReady = firewallSupported(firewall);

  return {
    describe() {
      return {
        router: {
          model: router.model,
          configured: routerReady,
          label: routerLabel(router),
          error: router.error,
        },
        fallback: {
          available: firewallReady,
          label: firewallLabel(firewall),
        },
        platform: process.platform,
      };
    },

    async execute(action, device, existing = null) {
      if (!ACTIONS.has(action)) throw new Error(`Unsupported access action "${action}".`);

      if (action === "unblock" && existing && existing.enforcement === "router") {
        if (!routerReady) {
          throw new Error("This action was enforced by the router/AP, but no router/AP controller is currently configured.");
        }
        try {
          const result = await runRouter(router, "unblock", device);
          return {
            requestedAction: action,
            effectiveAction: "unblocked",
            enforcement: "router",
            fallback: false,
            detail: result.detail,
            routerError: null,
          };
        } catch (error) {
          throw new Error(`Router/AP unblock failed: ${error.message}`);
        }
      }

      if (action === "unblock" && existing && existing.enforcement === "host-firewall") {
        if (!firewallReady) {
          throw new Error("This action was enforced by the host firewall, but the firewall fallback is not available.");
        }
        try {
          const result = await runFirewall(firewall, "unblock", device);
          return {
            requestedAction: action,
            effectiveAction: "unblocked",
            enforcement: "host-firewall",
            fallback: true,
            detail: result.detail,
            routerError: null,
          };
        } catch (error) {
          throw new Error(`Host firewall unblock failed: ${error.message}`);
        }
      }

      let routerError = router.error || (routerReady ? null : "No router/AP controller is configured.");
      let routerAttempted = false;
      if (routerReady) {
        routerAttempted = true;
        try {
          const result = await runRouter(router, action, device);
          return {
            requestedAction: action,
            effectiveAction: effectiveActionFor(action, false),
            enforcement: "router",
            fallback: false,
            detail: result.detail,
            routerError: null,
          };
        } catch (error) {
          routerError = error.message;
        }
      }

      if (!firewallReady) {
        const fallbackReason = firewall.block || firewall.unblock
          ? "the configured host firewall commands are incomplete"
          : `no host firewall fallback is available for ${process.platform}`;
        throw new Error(
          `${routerError || "Router/AP action failed."} Fallback failed: ${fallbackReason}.`
        );
      }

      try {
        const result = await runFirewall(firewall, action, device);
        const fallbackDetail = action === "disconnect"
          ? `${result.detail} A router/AP disconnect could not be performed, so the device is only blocked from this computer.`
          : result.detail;
        return {
          requestedAction: action,
          effectiveAction: effectiveActionFor(action, true),
          enforcement: "host-firewall",
          fallback: true,
          detail: routerAttempted && routerError
            ? `${fallbackDetail} Router/AP error: ${routerError}`
            : fallbackDetail,
          routerError: routerAttempted ? routerError : null,
        };
      } catch (error) {
        throw new Error(
          `Router/AP action failed (${routerError || "not configured"}) and host firewall fallback failed (${error.message}).`
        );
      }
    },
  };
}

module.exports = {
  createAccessController,
  resolveMacAddress,
};
