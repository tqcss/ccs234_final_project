# Ocula — Platform Compatibility, Dependencies, and Packaging

> **Status:** Batch 0 — platform design.
> **Targets:** Windows 10/11 x64 and Linux x64 (Ubuntu 22.04+/Debian 12+/Fedora 39+ class distributions).
> **Last updated:** 2026-11-29
> **Related:** [`ARCHITECTURE.md`](ARCHITECTURE.md), [`SECURITY.md`](SECURITY.md), [`ROADMAP.md`](ROADMAP.md)

---

## 1. Support policy

| Platform | Support level | Delivery artifact |
| --- | --- | --- |
| Windows 10 22H2 / Windows 11 (x64) | **Primary** — built and verified on a native Windows runner | Setup `.zip` (installer executable + payload), update `.tar.zst` |
| Ubuntu 24.04 LTS (x64) | **Primary** — built and verified on a native Linux runner | Setup `.tar.gz`, update `.tar.zst` |
| Other modern Linux (Debian 12+, Fedora 39+, Arch) | **Best effort** — same binary, dependency detection at runtime | Same as Ubuntu |
| Windows ARM64 | Best effort, only if a native ARM64 runner is available | Same layout, `win-arm64` name |
| macOS | **Out of scope** for this project | — |

Hutch/Electrobun builds are **host-native only**. There is no cross-compilation: the Windows artifact is produced on Windows, the Linux artifact on Linux. CI uses one runner per platform.

### 1.1 Minimum runtime requirements

| Requirement | Windows | Linux |
| --- | --- | --- |
| Webview runtime | WebView2 (Evergreen, preinstalled on Windows 11; bootstrapper available for Windows 10) | WebKitGTK 4.1 (`libwebkit2gtk-4.1-0`) |
| UI toolkit | — | GTK 3 (`libgtk-3-0`) |
| Tray/indicator | — | Ayatana AppIndicator (`libayatana-appindicator3-1`) |
| SVG rendering | — | `librsvg2-2` |
| Python runtime | Bundled (PyInstaller) | Bundled (PyInstaller) |
| Packet capture driver | Npcap (optional, for capture) | libpcap (usually present; `libpcap0.8`) |
| Disk | ~250 MB installed, plus data | ~250 MB installed, plus data |

The Linux `.deb`-style dependency list is also printed by the app when a required library is missing, with the exact `apt` command.

---

## 2. Capability matrix

Capabilities are **detected at runtime** and reported by `GET /system/capabilities`. The UI never assumes a capability from the OS name alone.

| Capability | Linux implementation | Windows implementation | Fallback | Privilege needed |
| --- | --- | --- | --- | --- |
| Interface inventory | `psutil.net_if_addrs` + `ip -j addr` | `psutil` + `Get-NetIPAddress` / `ipconfig` | psutil only | No |
| IPv4 addresses / prefix | `ip -j addr`, psutil | `Get-NetIPAddress`, psutil | psutil | No |
| IPv6 addresses / prefix | `ip -6 -j addr` | `Get-NetIPAddress -AddressFamily IPv6` | psutil | No |
| Default gateway | `ip route show default` | `Get-NetRoute -DestinationPrefix 0.0.0.0/0` | parse `route print` | No |
| DNS servers | `/etc/resolv.conf`, `resolvectl status` | `Get-DnsClientServerAddress` | dnspython system resolver | No |
| ICMP ping | system `ping` / `ping -6` | `ping.exe` / `ping -6` | Scapy ICMP (raw socket) | No (system ping); **root/Admin** for Scapy |
| Continuous ping | system ping per tick | same | Scapy | No / root |
| ARP table | `ip neigh`, `/proc/net/arp` | `Get-NetNeighbor -AddressFamily IPv4`, `arp -a` | — | No |
| IPv6 neighbor table | `ip -6 neigh` | `Get-NetNeighbor -AddressFamily IPv6` | — | No |
| ARP discovery sweep | Scapy `ARP()` broadcast | Scapy + Npcap | ICMP sweep + neighbor table | **root / Admin + Npcap** |
| NDP discovery | Scapy ICMPv6 Neighbor Solicitation, neighbor table | same | passive neighbor table | **root / Admin** |
| Traceroute | system `traceroute` / `tracepath` | `tracert.exe` | Scapy TTL probe (UDP/ICMP) | No / root |
| DNS lookup / reverse | `dnspython` | `dnspython` | `socket.getaddrinfo` / `gethostbyaddr` | No |
| Routing table | `ip route`, `ip -6 route` | `Get-NetRoute`, `route print` | — | No |
| Interface config detail | `ip -j addr`, `ethtool` | `Get-NetAdapter`, `netsh interface` | — | No |
| TCP connect / scan | `asyncio.open_connection` | same | — | No |
| UDP probe | connected UDP socket | same | — | No |
| MTU discovery | `ping -M do -s N` | `ping -f -l N` | Scapy DF probe | root (Scapy) |
| Packet capture | `dumpcap`/`tshark` | `dumpcap.exe`/`tshark.exe` + Npcap | Scapy `AsyncSniffer` + `PcapWriter` | **capture group / Admin + Npcap** |
| Firewall inspection | `ufw status`, `nft list ruleset`, `iptables -S` | `netsh advfirewall firewall show rule` | — | root (ufw/nft), Admin (netsh) |
| Native notifications | libnotify via Electrobun | Windows toast via Electrobun | In-app alert drawer | No |
| File dialogs | GTK via Electrobun | Win32 via Electrobun | — | No |
| Desktop tray | Ayatana AppIndicator | system tray | — | No |

### 2.1 Graceful degradation rules

1. A missing capability **disables only the dependent action**, never the module.
2. The UI shows a `CapabilityNotice` with `reason`, `remedy`, and `requires_privilege`.
3. The backend returns `409 feature_unavailable` with `details.remedy` if the action is attempted anyway.
4. No capability failure may crash startup, the dashboard, or unrelated modules.
5. Capability detection runs at startup and on demand (`POST /settings/dependencies/probe`), and the result is cached for the session.

---

## 3. Verified development environment (design-time snapshot)

The following was measured on the current development machine on 2026-11-29. It records what is **present** and what is **missing**, and it drives the fallback work in later batches.

| Item | Status |
| --- | --- |
| OS | Ubuntu 24.04 LTS, x64 |
| Active interface | `eth0`, `172.25.20.70/20` |
| Default gateway | `172.25.16.1` |
| Python | 3.14.6 (system), 3.14.7 (Anaconda venv) |
| `uv` | 0.11.21 |
| Node.js | 26.3.0 |
| Bun | 1.3.14 |
| Hutch | **not installed** (must be installed before Batch 1 smoke tests) |
| `tshark` / `dumpcap` | **not installed** → capture shows unavailable until configured |
| `traceroute` | **not installed** → system traceroute adapter unavailable; Scapy fallback needed |
| `dig` / `nslookup` | **not installed** → dnspython is mandatory, not optional |
| `arp` | **not installed** → use `ip neigh` on Linux |
| `ip`, `ping`, `ping6`, `ss` | present |
| Passwordless sudo | **not available** → raw-socket ICMP/ARP and capture are unavailable unprivileged in this environment |

**Consequences for the build plan:**

- The backend must treat **dnspython as a hard dependency** (no `dig` fallback on this machine).
- The traceroute adapter must prefer Scapy when the system binary is absent, and report `requires_privilege` when raw sockets are denied.
- Capture development in this environment uses **loopback + a non-privileged test mode** (recorded fixture parsing) until TShark or `CAP_NET_RAW` is available; the real engine path is verified in Batch 8 on a machine with capture permissions.
- Tests that require privileges are marked `@pytest.mark.privileged` and skipped with a clear reason, never silently passed.

---

## 4. Dependency list

Versions below were the current releases when this document was written. **Batch 1 pins exact versions in lockfiles**; this table is the approved dependency set, not a floating range.

### 4.1 Desktop shell

| Package | Version at design time | Purpose |
| --- | --- | --- |
| `electrobun` | `2.0.7` | Desktop runtime, windows, notifications, packaging |
| Hutch (CLI, machine-wide) | `0.30.0+` | Build/dev CLI, devkit resolution, packaging |
| Bun (Hutch-provided) | 1.3+ | Main-process runtime and script evaluation |
| TypeScript | 7.0.2 (native compiler, per the current Vite scaffold) | Shell and shared types |
| Zod | 4.x | Bootstrap/config validation |

### 4.2 Backend (Python)

| Package | Version at design time | Purpose |
| --- | --- | --- |
| Python | 3.12–3.14 (develop 3.14, package 3.13) | Runtime |
| `fastapi` | 0.165.0 | HTTP/WebSocket framework |
| `uvicorn[standard]` | 0.4x | ASGI server (loopback only) |
| `pydantic` | 2.x | Validation |
| `pydantic-settings` | 2.x | Environment configuration |
| `sqlalchemy` | 2.1.9 | ORM |
| `alembic` | 1.20.1 | Migrations |
| `scapy` | 2.8.0 | ARP/NDP/ICMP/TTL probes, Scapy capture fallback |
| `dnspython` | 2.x | DNS lookups (no system `dig` on target dev machine) |
| `psutil` | 7.x | Interfaces, counters, process info |
| `argon2-cffi` | 25.x | Argon2id password hashing |
| `reportlab` | 4.x | PDF report rendering |
| `structlog` | 25.x | Structured logging |
| `python-multipart` | 0.0.20+ | Form/file handling where needed |
| `httpx` | 0.28+ | Test client / dependency probes |
| `pytest` | 8.x | Tests |
| `pytest-asyncio` | 1.x | Async tests |
| `pyinstaller` | 6.22.3 | Backend packaging (supports Python 3.14) |

Deliberately **not** used: `aiosqlite`/async SQLAlchemy (sync + threadpool instead), `weasyprint` (system library burden), `python-nmap` (wraps an external binary and adds no value over connect scans), `netifaces` (unmaintained; psutil covers it).

### 4.3 Frontend (npm)

| Package | Version at design time | Purpose |
| --- | --- | --- |
| `react`, `react-dom` | 19.3.1 | UI |
| `typescript` | 7.0.2 | Types |
| `oxlint` | 1.94.0 | Lint (replaces ESLint in the scaffold) |
| `vite` | 8.4.0 | Build/dev server |
| `@vitejs/plugin-react` | 6.x | React fast refresh |
| `tailwindcss` + `@tailwindcss/vite` | 4.3.5 | Styling |
| `react-router` | 7.18.7 | Routing (`createHashRouter`) |
| `@tanstack/react-query` | 5.108.4 | Server state |
| `zustand` | 5.1.0 | Client state |
| `recharts` | 3.11.2 | Charts |
| `@xyflow/react` | 13.0.3 | Topology graph |
| `lucide-react` | latest 0.x | Supplemental icons |
| `material-symbols` | 0.49.0 | Primary icon font (`rounded.css`) |
| `@fontsource/poppins` | 5.x | Headings |
| `@fontsource/inter` | 5.x | Body |
| `@fontsource/ibm-plex-mono` | 5.x | Technical values |
| `react-hook-form` | 7.x | Forms |
| `zod` | 4.x | Client validation |
| `vitest` | 5.1.2 | Unit tests |
| `@testing-library/react` | 16.x | Component tests |
| `@testing-library/user-event` | 14.x | Interaction tests |
| `msw` | 2.x | API mocking |
| `@playwright/test` | 1.65.1 | E2E |
| `jsdom` | 27.x | Test environment |

All frontend assets (fonts, icon font, CSS) are bundled at build time. **No runtime CDN request is permitted**; a CI check greps the built bundle for `fonts.googleapis.com`, `fonts.gstatic.com`, and `unpkg.com`.

### 4.4 Bundled data files

| File | Source | Purpose |
| --- | --- | --- |
| `manuf.txt` | Wireshark manufacturer database (redistributable) | Offline OUI → vendor lookup |
| `common_ports.json` | IANA service names + curated risk hints | Port scanner catalog |
| `insecure_services.json` | Curated (Telnet, FTP, TFTP, SNMPv1, etc.) | Security rules |
| Report fonts | OFL/Apache-licensed TTFs | Embedded PDF typography |
| `THIRD_PARTY_NOTICES.md` | Generated | License compliance |

---

## 5. Privilege requirements and elevation

Ocula never asks for elevated privileges at install time and never runs the UI elevated.

| Feature | Linux | Windows | Strategy |
| --- | --- | --- | --- |
| Interface/address/route reading | none | none | Always available |
| System ping | none | none | Default ICMP path |
| TCP/UDP connect scans | none | none | Always available |
| ARP/NDP discovery | `CAP_NET_RAW` (or root) | Administrator + Npcap | Detect; offer guidance; fall back to neighbor-table + ICMP sweep |
| Scapy ICMP fallback | `CAP_NET_RAW` | Administrator | Detect; report `requires_privilege` |
| Packet capture | `CAP_NET_RAW` + `dumpcap` group | Administrator + Npcap | Detect; report unavailable with remedy |
| Firewall inspection | root for `nft`/`ufw` | Administrator for `netsh` | Detect; skip with a note |

**Rules:**

1. The packaged app runs as the normal user. There is **no** `sudo`/UAC self-elevation from the app.
2. If a privileged feature is requested without privilege, the API returns `409 feature_unavailable` with a remedy string (for example `sudo setcap cap_net_raw,cap_net_admin+eip <dumpcap>` or "Install Npcap with WinPcap API compatibility").
3. The Settings → Dependencies page explains how to grant capture rights once, outside the app.
4. Privileged helpers, if ever added, must be separate, minimal, argument-validated executables — never a general "run as root" bridge.

---

## 6. External tool detection

| Tool | Detection | Used for | If absent |
| --- | --- | --- | --- |
| `tshark` | `shutil.which("tshark")` or configured path; `tshark -v` | Live packet metadata | Scapy fallback or capture unavailable |
| `dumpcap` | `shutil.which("dumpcap")`; version | Durable pcapng writing | TShark-only live mode or Scapy |
| `ping` / `ping.exe` | `shutil.which`; OS-specific flags | ICMP | Scapy ICMP |
| `traceroute` / `tracert` | `shutil.which` | Hop discovery | Scapy TTL probe |
| `ip` / `route` / `netsh` | `shutil.which` | Routes, addresses, neighbors | psutil / `Get-Net*` |
| `ufw` / `nft` / `iptables` | `shutil.which` | Firewall inspection | Skip with note |
| `ethtool` | `shutil.which` | Link speed/duplex | psutil speed only |

Configured paths (for example a non-PATH TShark install) are stored in `app_settings` and validated: the path must be absolute, exist, be a regular file, and be executable. Validation failure keeps the previous value and returns `422`.

---

## 7. Packaging pipeline

```
┌─────────────────────────────── Linux runner ───────────────────────────────┐
│ 1. uv sync --frozen                    → backend/.venv                     │
│ 2. uv run pytest                       → tests must pass                   │
│ 3. scripts/build-backend.sh            → backend/dist/ocula-backend/       │
│ 4. bun run --cwd web build             → web/dist/                         │
│ 5. hutch electrobun build --env=stable → artifacts/linux-x64-Ocula-Setup... │
│ 6. scripts/verify-artifacts.ts         → structure + offline launch check  │
└────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────── Windows runner ──────────────────────────────┐
│ Same steps with build-backend.ps1 and Windows artifact names.              │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.1 Backend bundle (PyInstaller, one-folder)

```
backend/dist/ocula-backend/
├── ocula-backend              # launcher (ocula-backend.exe on Windows)
└── _internal/
    ├── python3xx.dll / libpython3.xx.so
    ├── fastapi/, uvicorn/, sqlalchemy/, scapy/, dns/, psutil/, argon2/, reportlab/
    ├── ocula/                 # application package
    ├── alembic/               # migrations
    └── ocula/data/            # manuf.txt, common_ports.json, report fonts
```

Key `ocula-backend.spec` requirements:

- `hiddenimports` for Uvicorn workers/protocols, SQLAlchemy dialects, Scapy layers actually used, `argon2_cffi_bindings`, ReportLab fonts.
- `datas` for `alembic/`, `ocula/data/`, and `alembic.ini` (or an in-code Alembic config).
- `excludes` for `tkinter`, `matplotlib`, `PyQt*`, `IPython`, `pytest` (test-only), and unused Scapy contrib layers.
- `console=False` on Windows so no console window appears; logs go to `userLogs/backend.log`.
- One-folder, not one-file: faster start, fewer antivirus false positives, easier diagnosis.
- `--noupx`; UPX-packed Python binaries trigger AV heuristics.

### 7.2 Resource layout in the packaged app

```
Ocula.app resources (Linux: Ocula/resources; Windows: Ocula/resources)
├── app/                     # Electrobun bun bundle
├── views/mainview/          # Vite production build
├── backend/ocula-backend*   # PyInstaller output
├── assets/                  # icons, notices
└── build.json
```

`electrobun.config.ts` copies `web/dist` → `views/mainview` and `backend/dist/ocula-backend` → `backend`.

### 7.3 Data locations

| Data | Linux | Windows |
| --- | --- | --- |
| Database, captures, reports, backups | `~/.local/share/Ocula/` (`Utils.paths.userData`) | `%APPDATA%\Ocula\` |
| Logs | `~/.local/state/Ocula/logs/` (`Utils.paths.userLogs`) | `%LOCALAPPDATA%\Ocula\logs\` |
| Config overrides | same as data | same as data |

The exact directory comes from Electrobun's `Utils.paths`; the backend receives it via `OCULA_DATA_DIR` and never guesses. Packaged resources are read-only and are never written at runtime.

### 7.4 Build hooks

| Hook | Action |
| --- | --- |
| `preBuild` | Fail if `web/dist/index.html` or `backend/dist/ocula-backend` is missing; validate the Electrobun version pin |
| `postBuild` | Copy `THIRD_PARTY_NOTICES.md`, write `build-info.json` (git SHA, timestamp, versions), compute checksums |
| `postWrap` | Verify the resource tree and the launcher exist |
| CI verify | Launch the packaged app headlessly where possible, assert `/health` responds, then quit |

### 7.5 Artifact naming

| Platform | Installer | Update |
| --- | --- | --- |
| Windows x64 | `win-x64-Ocula-Setup.zip` | `stable-win-x64-Ocula.tar.zst` |
| Linux x64 | `linux-x64-Ocula-Setup.tar.gz` | `stable-linux-x64-Ocula.tar.zst` |

Update packaging is produced for completeness; Ocula does **not** phone home for updates in v1. Updates are manual.

---

## 8. Cross-platform implementation rules

1. **No shell interpolation.** Every subprocess uses an argv array (`subprocess.run([...], shell=False)`) and a validated argument set.
2. **OS-specific parsers live in `net/`**, never in services. `net/windows.py` parses `ipconfig`/`netsh`/`Get-Net*` JSON; `net/interfaces.py` dispatches by `sys.platform`.
3. **Prefer structured output.** Linux `ip -j` and PowerShell `ConvertTo-Json` are used where available; text parsing is the fallback and is covered by fixtures captured from real machines.
4. **Encoding.** All subprocess output is decoded as UTF-8 with `errors="replace"`; Windows commands are run with `encoding="utf-8"` where possible, otherwise the OEM code page is handled explicitly.
5. **Path handling.** Use `pathlib.Path`; never concatenate separators; validate that generated paths resolve inside the data directory (`Path.resolve().is_relative_to(...)`).
6. **Line endings and locale.** Timestamps are UTC ISO-8601; numbers are formatted by the frontend, not the backend; no locale-dependent parsing.
7. **Case sensitivity.** MAC addresses are normalized to lowercase colon form; usernames to lowercase; interface names are compared case-sensitively on Linux and case-insensitively on Windows.
8. **Long paths (Windows).** All generated filenames are short (`capture-YYYYMMDD-HHMMSS.pcapng`), avoiding MAX_PATH issues.
9. **Firewall prompts (Windows).** The app does not listen on any external interface, so no inbound firewall rule is required. Outbound probes are ordinary client sockets.
10. **Antivirus.** One-folder PyInstaller output, no UPX, signed installers where possible; document exclusions if a scanner flags the launcher.

---

## 9. Platform verification checklist

Each release build is verified on its native platform:

- [ ] App launches from the packaged artifact with no development tooling installed.
- [ ] Window loads `views://mainview/index.html`; no network requests to the internet.
- [ ] Backend starts, migrates a fresh database, and `/health` returns ready.
- [ ] Login as Admin, Standard, and Guest; RBAC denials behave correctly.
- [ ] Interface inventory matches the OS (`ip addr` / `ipconfig`).
- [ ] Ping, traceroute (or fallback), DNS lookup, TCP connect, and subnet calculator work.
- [ ] Discovery runs on the local subnet (or reports the exact missing capability).
- [ ] Monitoring session produces real samples and charts.
- [ ] Port scan against a controlled host returns real results.
- [ ] Capture starts and stops, or reports the exact missing capability with a remedy.
- [ ] Security assessment and health score compute from real data.
- [ ] PDF/CSV/JSON/TXT reports generate and open.
- [ ] Native notification fires on a test alert.
- [ ] Quit terminates the backend process (no orphan) and releases the lock.
- [ ] Restart preserves data and marks interrupted sessions correctly.
- [ ] Uninstall leaves user data unless the user removes it (documented).
