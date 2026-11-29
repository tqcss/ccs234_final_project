# Ocula — System Architecture

> **Status:** Batch 0 — architecture and project structure (design only, no feature implementation).
> **Last updated:** 2026-11-29
> **Authoritative specification:** [`AGENTS.md`](../AGENTS.md)
> **Visual reference:** [`ecolearn-dashboard-spec.md`](../ecolearn-dashboard-spec.md) (the referenced screenshot is not present in the repository — see [Open questions](#14-open-questions)).

---

## 1. Purpose and scope

Ocula is a local-first desktop network intelligence and diagnostics suite for Windows and Linux. It must perform real networking operations, persist operational history, enforce role-based access control in the backend, and run entirely offline.

This document fixes the implementation architecture before any feature work begins. It defines:

- process topology and trust boundaries;
- the Electrobun desktop shell and backend supervision contract;
- the FastAPI module layout and service boundaries;
- the frontend application structure and data flow;
- the target repository layout;
- build, development, and packaging workflows;
- the architecture decisions and rejected alternatives that later batches must respect.

Companion documents:

| Document | Contents |
| --- | --- |
| [`DATABASE.md`](DATABASE.md) | ERD, table dictionary, indexes, retention, migrations |
| [`API.md`](API.md) | REST endpoint specification, WebSocket event specification |
| [`RBAC.md`](RBAC.md) | Permission catalog and Admin/Standard/Guest matrix |
| [`DESIGN.md`](DESIGN.md) | Visual system, design tokens, layout and module UI specification |
| [`PLATFORM.md`](PLATFORM.md) | OS compatibility, capability detection, dependencies, packaging |
| [`SECURITY.md`](SECURITY.md) | Threat model, controls, residual risks |
| [`ROADMAP.md`](ROADMAP.md) | Eight-batch implementation plan and risk register |

---

## 2. Architecture principles

1. **Local by construction.** The backend binds only to `127.0.0.1`. There is no cloud service, external identity provider, telemetry, or runtime CDN dependency.
2. **One privileged shell, one authoritative API.** Electrobun owns windows, lifecycle, and native notifications. FastAPI owns all data and every state-changing operation. The webview never gets direct filesystem, process, or database access.
3. **Backend-enforced authorization.** UI hiding is a usability feature, not a security control. Every REST route and every WebSocket topic is authorized server-side.
4. **Real operations, explicit unavailability.** Networking features use actual OS sockets, Scapy, TShark, and native utilities. When a capability is unavailable, the UI reports the reason and the remedy; it never substitutes fake data.
5. **Vertical slices, stable contracts.** Each batch delivers a working end-to-end slice (schema → service → API → UI → test). API and event contracts are versioned and documented before implementation.
6. **No invented network facts.** Topology edges, device categories, and security findings are derived only from observed data, with `confirmed` vs `potential` confidence where appropriate.
7. **Boring, testable backend internals.** Synchronous SQLAlchemy inside FastAPI's threadpool for database work; `asyncio` for I/O and long-running jobs; adapters around every OS-specific command so tests can substitute fakes.
8. **Pin the platform.** Electrobun `2.0.7` (current stable at design time), Hutch `0.30.0+`, Bun (Hutch-provided), Python 3.12–3.14, Node 22+ for tooling. Exact versions are locked in Batch 1 and recorded in [`PLATFORM.md`](PLATFORM.md).

---

## 3. System context

```mermaid
flowchart LR
    subgraph Desktop["Electrobun desktop application (per-user install)"]
        direction TB
        Main["Bun main process<br/>lifecycle · windows · menus · notifications · backend supervisor"]
        Webview["System webview<br/>React + TypeScript UI<br/>views://mainview/index.html"]
        Main -->|"spawn / health / SIGTERM"| Backend
        Main -->|"inline preload bootstrap<br/>(API base URL + client key)"| Webview
        Main <-->|"minimal RPC<br/>bootstrap fallback · open logs"| Webview
        Main <-->|"desktop WebSocket<br/>alert notifications"| Backend
    end

    subgraph Backend["FastAPI backend (127.0.0.1, ephemeral port)"]
        direction TB
        API["REST /api/v1"]
        WS["WebSocket /ws"]
        Services["Services<br/>auth · discovery · monitoring · diagnostics<br/>portscan · capture · security · alerts · reports"]
        Tasks["Task manager<br/>progress · cancellation · concurrency"]
        ORM["SQLAlchemy 2.x + Alembic"]
        API --> Services
        WS --> Services
        Services --> Tasks
        Services --> ORM
    end

    DB[("SQLite<br/>userData/ocula.db")]
    Captures[("Capture files<br/>userData/captures/*.pcapng")]
    OS["Operating system<br/>sockets · ip/arp · ping · DNS<br/>TShark/dumpcap · Scapy · firewall"]
    Webview <-->|"HTTPS-equivalent loopback REST<br/>Bearer session + X-Ocula-Key"| API
    Webview <-->|"WebSocket<br/>first-message auth"| WS
    ORM --> DB
    Services --> Captures
    Services --> OS
```

### 3.1 Process and trust boundaries

| Boundary | Trust | Rule |
| --- | --- | --- |
| Webview ↔ FastAPI | Semi-trusted UI | Loopback HTTP/WS, random client key, bearer session token, Origin validation, strict CORS. No cookies, no ambient credentials. |
| Electrobun main ↔ FastAPI | Trusted local service | Same client key; desktop notification channel is service-only. |
| FastAPI ↔ OS | Privileged capability | All subprocesses use argv arrays (never a shell); targets, interface names, filters, and paths are validated. |
| FastAPI ↔ SQLite/captures | Sensitive local data | Files live under the per-user application data directory; paths are server-generated; downloads are path-confined. |
| Other local processes | Untrusted | Cannot call the API without the per-run client key and a valid session. The key is not written to disk. |
| Internet | Not required | No runtime requests. Fonts, icons, OUI data, and documentation assets are bundled. |

### 3.2 Runtime ports

| Port | Owner | Binding | Lifetime |
| --- | --- | --- | --- |
| Ephemeral TCP port (production) | FastAPI/Uvicorn | `127.0.0.1` only | Backend process lifetime |
| `8765` (development only) | FastAPI/Uvicorn | `127.0.0.1` only | Developer session |
| `5173` (development only) | Vite dev server | `localhost` | Developer session |

The production port is selected by the Electrobun supervisor by binding `127.0.0.1:0`, reading the assigned port, and closing the probe socket. The supervisor retries up to five candidate ports if the backend reports a bind failure. The backend never binds `0.0.0.0`, never enables Uvicorn's proxy headers, and never trusts forwarded headers.

---

## 4. Desktop architecture (Electrobun)

### 4.1 Stack decision

| Concern | Decision | Rationale |
| --- | --- | --- |
| Electrobun release | Pin an exact release (`2.0.7` at design time) via `electrobun.version` in `hutch.config.ts` | Electrobun 2.x is current; an exact pin prevents devkit drift. |
| Main-process runtime | **Bun** (`build.mainProcess: "bun"`) | Default, stable runtime. Cottontail is explicitly experimental and is not used. |
| Build orchestration | Hutch 0.30.0+ with a project-pinned Electrobun release | Official workflow: `hutch electrobun init`, `hutch run dev`, `hutch electrobun build`. |
| UI delivery | Vite production build copied to `views/mainview` and loaded as `views://mainview/index.html` | Keeps the UI independent of the backend process; no static server needed in production. |
| Dev UI delivery | Vite dev server at `http://localhost:5173` with HMR | Official `dev:hmr` pattern for React/Vite templates. |
| IPC | REST + WebSocket for application data; typed Electrobun RPC only for bootstrap fallback and shell conveniences | The backend is the single source of truth; RPC is not a second API surface. |
| Notifications | Main process connects to the backend's desktop WebSocket and calls `Utils.showNotification` | Works even when the main window is hidden or on another page. |

### 4.2 Desktop initialization sequence

```mermaid
sequenceDiagram
    autonumber
    participant OS as OS / user
    participant Main as Electrobun main (Bun)
    participant BE as FastAPI backend
    participant WV as Webview (React)

    OS->>Main: Launch application
    Main->>Main: Acquire single-instance lock in userData
    Main->>Main: Resolve userData / userLogs / resources
    Main->>Main: Generate 256-bit client key (in memory)
    Main->>Main: Select free loopback port
    Main->>BE: Spawn with env (port, data dir, log dir, client key, parent PID)
    loop until healthy or timeout (20 s)
        Main->>BE: GET /health (X-Ocula-Key)
        BE-->>Main: 200 {status, version, db, migrations}
    end
    alt backend healthy
        Main->>WV: Create BrowserWindow with inline preload bootstrap
        WV->>WV: Validate bootstrap, restore session, route
        Main->>BE: Open /ws/desktop (service channel)
    else backend failed
        Main->>OS: Show error window with log path, Retry, Quit
    end
    OS->>Main: Quit
    Main->>BE: SIGTERM (Windows: taskkill /T)
    BE-->>Main: Graceful exit
    Main->>OS: Release lock, quit
```

### 4.3 Backend supervision contract

The supervisor lives in `src/bun/backend/supervisor.ts` and is the only component allowed to spawn or terminate the backend.

**Spawn contract**

| Item | Value |
| --- | --- |
| Executable (packaged) | `PATHS.RESOURCES_FOLDER/backend/ocula-backend` (`ocula-backend.exe` on Windows) |
| Executable (development) | `backend/.venv/bin/python -m ocula` (`backend/.venv/Scripts/python.exe` on Windows) |
| Working directory | `Utils.paths.userData` |
| Environment | `OCULA_ENV`, `OCULA_HOST=127.0.0.1`, `OCULA_PORT`, `OCULA_DATA_DIR`, `OCULA_LOG_DIR`, `OCULA_CAPTURE_DIR`, `OCULA_CLIENT_KEY`, `OCULA_PARENT_PID`, `OCULA_LOG_LEVEL` |
| Stdio | `stdin: ignore`, `stdout/stderr: pipe`; lines are mirrored to `userLogs/backend.log` and an in-memory ring buffer (last 200 lines) for error reporting |
| Window hiding (Windows) | Spawn with a hidden console (`windowsHide` / `CREATE_NO_WINDOW`) so no terminal flashes |
| Shutdown | `SIGTERM`, wait 5 s, then force-kill the process tree |
| Orphan protection | Backend polls `OCULA_PARENT_PID` every 5 s and exits if the parent disappears |

**Health and readiness**

- `GET /health` requires `X-Ocula-Key` and returns `{status, version, uptime_s, pid, db: {ok, migration}, capture: {engine, available}}`.
- Readiness requires a successful Alembic migration and an open SQLite connection.
- Startup timeout: 20 s (first launch may run migrations). Progress is shown in a splash window.
- Failure policy: three restart attempts within 60 s (1 s, 2 s, 4 s backoff). After that, the app enters a fatal state with a Retry action; it does not silently run without a backend.

**Shutdown policy**

1. `before-quit` fires.
2. Stop accepting new windows and close the desktop WebSocket.
3. Send `SIGTERM`; backend cancels tasks, stops captures, checkpoints WAL, and exits.
4. After 5 s, force-kill the process tree (`taskkill /PID <pid> /T /F` on Windows).
5. Release the single-instance lock.

### 4.4 Bootstrap and IPC

The webview must learn the ephemeral API port and the per-run client key before it can call the API. The primary mechanism is an **inline preload script** set on `BrowserWindow`:

```ts
const bootstrap = {
  apiBaseUrl: `http://127.0.0.1:${port}`,
  clientKey,
  appVersion,
  platform: process.platform,
  isDev,
};
const preload = `window.__OCULA_BOOTSTRAP__ = Object.freeze(${JSON.stringify(bootstrap).replace(/</g, "\\u003c")});`;
```

The React entry point reads `window.__OCULA_BOOTSTRAP__`, validates it with Zod, and stores it in memory. It is never written to `localStorage` or logs. The URL hash remains free for `HashRouter`.

Fallback: a minimal typed RPC method `getBootstrap` returns the same object if the preload did not run (for example, a future renderer change). The RPC surface is intentionally tiny:

| Direction | Method | Purpose |
| --- | --- | --- |
| webview → main | `getBootstrap` | Bootstrap fallback only |
| webview → main | `openLogsFolder` | Open `userLogs` via `Utils.openPath` |
| webview → main | `openDataFolder` | Open `userData` |
| webview → main | `getShellInfo` | App version, platform, dev flag |
| main → webview | `backendStatus` | `starting`, `ready`, `restarting`, `failed` (for the global banner) |

No RPC method mutates application data. All mutations go through FastAPI with a session token.

### 4.5 Window, menu, and navigation policy

- Default window: `1440 × 900`, minimum `1100 × 720`, centered, title `Ocula`.
- `titleBarStyle: "default"` (native chrome). The reference layout assumes a content area, not a frameless window.
- The webview may navigate only within `views://mainview/*` (and `http://localhost:5173/*` in development). `win.webview.setNavigationRules([...])` plus the `will-navigate` event block everything else; external links open with `Utils.openExternal`.
- `allowedProtocols`: `views: true`, `appData: false`. The UI does not read mutable files through `appdata://`; downloads go through authenticated API endpoints.
- Application menu: File (Quit), Edit (standard roles), View (Reload, Zoom, DevTools in dev), Help (About, Open logs, Documentation).
- Single instance: `userData/ocula.lock` contains `{pid, startedAt, version}`. A live PID shows a message box and exits; a stale lock is replaced.
- On Linux, missing WebKitGTK/GTK runtime libraries are detected at startup and reported with the distribution package names.

### 4.6 Native notifications

```mermaid
sequenceDiagram
    participant Engine as Alert engine
    participant WS as /ws/desktop
    participant Main as Electrobun main
    participant OS as OS notification center

    Engine->>WS: desktop.notification {severity, title, body, alert_id, dedup_key}
    WS->>Main: frame
    Main->>Main: rate-limit (dedup_key, 5 min) + severity filter
    Main->>OS: Utils.showNotification({title, subtitle, body})
```

- The desktop channel authenticates with the client key only; it carries no user session and is restricted to notification events.
- The backend applies a per-alert cooldown; the main process applies a second cooldown so a reconnect cannot spam the OS.
- Notification failures are logged but never block alert persistence.
- A "Test notification" action in Settings (admin) verifies the OS path end to end.

### 4.7 Packaging and Python distribution

**Frontend:** Vite builds `web/dist`; `electrobun.config.ts` copies it to `views/mainview`. `base: "./"` and `HashRouter` make the bundle work under the custom scheme.

**Backend:** PyInstaller **one-folder** build (`--onedir`), produced on each target OS and architecture:

```
backend/dist/ocula-backend/
├── ocula-backend          # launcher (ocula-backend.exe on Windows)
└── _internal/             # CPython runtime, packages, data, Alembic migrations
```

`electrobun.config.ts` copies `backend/dist/ocula-backend` to `Resources/backend`. The supervisor launches `Resources/backend/ocula-backend`. One-folder is chosen over one-file because startup is faster, antivirus false positives are fewer, and native libraries (Scapy dependencies) are easier to diagnose.

**What is bundled:** CPython, FastAPI/Uvicorn, SQLAlchemy/Alembic, Scapy, dnspython, psutil, argon2-cffi, ReportLab, the OUI database, common-port catalog, report fonts, and migrations.

**What is not bundled:** TShark/dumpcap (GPL, large, and normally installed with Wireshark), Npcap on Windows, and system ping/traceroute utilities. These are detected at runtime; the app degrades gracefully and points to the remedy.

**Build artifacts:**

| Platform | Installer | Update archive |
| --- | --- | --- |
| Windows x64 | `win-x64-Ocula-Setup.zip` (setup executable + payload) | `stable-win-x64-Ocula.tar.zst` |
| Linux x64 | `linux-x64-Ocula-Setup.tar.gz` | `stable-linux-x64-Ocula.tar.zst` |

Hutch builds only for the host OS/architecture. Windows and Linux artifacts are produced on native CI runners. macOS is not a delivery target for this project.

**Build pipeline:**

```
scripts/build-backend.(sh|ps1)   # uv sync + PyInstaller onedir
scripts/build-web.ts             # vite build (base "./")
hutch electrobun build --env=stable
```

`preBuild` validates that `backend/dist/ocula-backend` and `web/dist/index.html` exist and fails with a clear message otherwise.

---

## 5. Backend architecture

### 5.1 Layering rules

```
api/            HTTP and WebSocket adapters only: parse, authorize, call a service, map errors
schemas/        Pydantic request/response models; no database imports
services/       Business logic and orchestration; no FastAPI imports
repositories/   SQLAlchemy queries; no business rules
models/         SQLAlchemy ORM entities
net/            OS and protocol adapters; no database imports
tasks/          Task registry, progress, cancellation, concurrency
ws/             Connection hub, topic ACL, event envelopes
workers/        Long-lived background loops (monitoring, retention, alerts)
```

A service may depend on repositories, adapters, the task manager, and the event bus. A repository may not import a service. An API module may not execute SQL directly. This keeps networking logic testable without HTTP and keeps HTTP concerns out of the networking layer.

### 5.2 Module structure

```
backend/ocula/
├── main.py                 # create_app(), lifespan, router registration, middleware
├── __main__.py             # CLI entry point for `python -m ocula` and PyInstaller
├── core/
│   ├── config.py           # pydantic-settings; env + CLI overrides
│   ├── security.py         # Argon2id, token generation/hashing, constant-time compare
│   ├── rbac.py             # Role, Permission, PERMISSIONS, require_permission
│   ├── errors.py           # AppError hierarchy + exception handlers
│   ├── logging.py          # structlog JSON/console, request IDs, secret redaction
│   ├── rate_limit.py       # in-memory sliding windows (login, scans, captures)
│   ├── time.py             # UTC helpers, ISO-8601 serialization
│   └── paths.py            # data/capture/report/log paths; path confinement
├── api/
│   ├── deps.py             # db session, current session, current user, permissions, pagination
│   ├── v1/
│   │   ├── auth.py         # setup, login, guest, logout, me, password
│   │   ├── users.py        # admin user management
│   │   ├── system.py       # host info, capabilities, interfaces, health
│   │   ├── overview.py     # dashboard aggregate + health score
│   │   ├── discovery.py    # sessions, devices, duplicates, CSV
│   │   ├── monitoring.py   # sessions, metrics, live snapshot
│   │   ├── diagnostics.py  # ping, traceroute, DNS, tables, TCP/UDP, MTU, subnet
│   │   ├── portscan.py     # scans, results, exports
│   │   ├── capture.py      # capture lifecycle, packets, stats, downloads
│   │   ├── security.py     # findings, assessment runs
│   │   ├── topology.py     # graph projection + exports
│   │   ├── alerts.py       # alerts, rules, acknowledgements
│   │   ├── reports.py      # generation, listing, download
│   │   ├── history.py      # unified history queries
│   │   ├── settings.py     # settings, dependencies, retention
│   │   ├── audit.py        # audit log queries/exports
│   │   └── tasks.py        # task status/cancel
│   └── ws.py               # /ws endpoint, auth handshake, topic dispatch
├── db/
│   ├── base.py             # DeclarativeBase, naming conventions
│   ├── session.py          # engine, SessionLocal, PRAGMAs, get_db
│   ├── migrations.py       # programmatic Alembic upgrade
│   └── seed.py             # default alert rules, settings, common ports
├── models/                 # one module per aggregate (see DATABASE.md)
├── schemas/                # request/response DTOs, pagination, errors
├── repositories/           # users, sessions, devices, metrics, scans, captures, ...
├── services/
│   ├── auth_service.py
│   ├── audit_service.py
│   ├── system_service.py
│   ├── discovery_service.py
│   ├── monitoring_service.py
│   ├── diagnostics_service.py
│   ├── portscan_service.py
│   ├── capture_service.py
│   ├── security_service.py
│   ├── health_service.py
│   ├── alert_service.py
│   ├── topology_service.py
│   ├── report_service.py
│   ├── history_service.py
│   ├── settings_service.py
│   └── retention_service.py
├── net/
│   ├── capabilities.py     # OS, privileges, tool discovery, feature flags
│   ├── interfaces.py       # psutil + OS address/route/DNS adapters
│   ├── ping.py             # SystemPing / ScapyPing + selector
│   ├── traceroute.py       # SystemTraceroute / ScapyTraceroute
│   ├── dns.py              # dnspython forward/reverse
│   ├── neighbors.py        # ARP/NDP tables
│   ├── routes.py           # routing table
│   ├── tcp.py              # TCP connect + banner inspection
│   ├── udp.py              # best-effort UDP probe
│   ├── mtu.py              # DF-based MTU discovery
│   ├── subnet.py           # ipaddress-based calculators
│   ├── oui.py              # offline MAC vendor lookup
│   ├── capture/
│   │   ├── base.py         # CaptureEngine protocol
│   │   ├── tshark.py       # dumpcap file capture + tshark live dissection
│   │   └── scapy.py        # AsyncSniffer fallback + PcapWriter
│   └── windows.py          # Windows-specific command output parsing
├── tasks/
│   ├── manager.py          # registry, semaphores, timeouts, cancellation
│   └── models.py           # TaskRecord, TaskStatus, Progress
├── ws/
│   ├── hub.py              # connections, topics, queues, backpressure
│   ├── auth.py             # first-message auth, session validation
│   └── events.py           # event names and envelope builders
├── workers/
│   ├── monitoring_worker.py
│   ├── alert_worker.py
│   ├── retention_worker.py
│   └── watchdog.py         # parent PID check
├── reports/
│   ├── builders/           # data collection per report type
│   ├── renderers/          # pdf.py, csv.py, json.py, txt.py
│   └── assets/             # embedded fonts, cover template
└── data/
    ├── manuf.txt           # offline OUI prefixes
    ├── common_ports.json
    └── insecure_services.json
```

### 5.3 Service boundaries

| Service | Owns | May call | Must not |
| --- | --- | --- | --- |
| `auth_service` | Users, sessions, password policy, login throttling, guest sessions | user/session repos, audit, settings | Touch network adapters |
| `system_service` | Host info, interface inventory, capability report, dependency status | `net.*`, settings repo | Mutate OS network configuration |
| `discovery_service` | Discovery sessions, CIDR validation, device upsert, duplicate detection | `net.ping`, `net.neighbors`, `net.oui`, device repo, audit, WS | Perform port scans or captures |
| `monitoring_service` | Monitoring sessions, metric windows, live snapshots | `net.ping`, `net.interfaces`, metric repos, alert service, WS | Write reports |
| `diagnostics_service` | One-shot diagnostics, task wrappers, result persistence | `net.*`, task manager, diagnostic repo, audit | Bypass target validation |
| `portscan_service` | TCP/UDP connect scans, service/banner identification, results | `net.tcp`, `net.udp`, task manager, scan repos, audit | Exploit services or send payloads beyond benign probes |
| `capture_service` | Engine selection, capture lifecycle, packet stream, stats, file retention | `net.capture.*`, task manager, capture repos, audit, WS | Parse packets in the event loop |
| `security_service` | Rule evaluation, findings, severity, recommendations | device/scan/capture/metric repos, alert service | Claim a potential risk as confirmed |
| `health_service` | Transparent scoring and recommendations | metric/device/finding repos | Hide unavailable metrics as zero |
| `alert_service` | Rule evaluation, dedup, lifecycle, notification events | alert repos, settings, WS | Send OS notifications directly |
| `topology_service` | Graph projection from observed devices and gateway | device/interface repos | Invent switch/AP/physical links |
| `report_service` | Report snapshots, renderers, file lifecycle | all read repositories, task manager, audit | Include secrets or raw packet payloads |
| `history_service` | Unified queries and filters across operational tables | read repositories | Mutate records |
| `retention_service` | Expired-record cleanup, file deletion, vacuum | all repositories, audit | Delete users, settings, or open findings |

### 5.4 Networking adapter strategy

Every OS-dependent operation sits behind a protocol with at least two implementations: a native/system implementation and a fallback (or a deterministic fake for tests).

| Capability | Preferred | Fallback | Unavailable when |
| --- | --- | --- | --- |
| Interface inventory | `psutil` + OS address/route commands | `ip addr`/`ifconfig` parsing | No interface data can be read |
| ICMP ping | System `ping`/`ping.exe` (unprivileged) | Scapy ICMP (raw socket) | Neither works |
| Continuous monitoring | System ping per tick, aggregated | Scapy ICMP | No ping path |
| ARP discovery | Scapy ARP scan (raw socket) | `ip neigh` / `arp -a` + ICMP sweep | No raw socket and no neighbor table |
| IPv6 discovery | NDP table + optional multicast ping | Passive neighbor table only | IPv6 disabled |
| Traceroute | System `traceroute`/`tracert` | Scapy TTL probe | Neither available |
| DNS | `dnspython` with system resolvers | `socket.getaddrinfo` | DNS subsystem unavailable |
| TCP connectivity/scan | `asyncio.open_connection` | — | Always available |
| UDP probe | Connected UDP socket + response/ICMP hint | — | Always available (best effort) |
| MTU discovery | System ping with DF flag | Scapy DF probe | No raw socket/DF support |
| Packet capture | `dumpcap` file + `tshark` live metadata | Scapy `AsyncSniffer` + `PcapWriter` | No engine or no privilege |
| Firewall inspection | `ufw`/`nft`/`iptables` (Linux), `netsh advfirewall` (Windows) | — | Not permitted or not installed |

`net/capabilities.py` produces a single `CapabilityReport` consumed by `/system/capabilities`, the Settings page, and the UI's unavailable-feature states. The report includes `available`, `reason`, `remedy`, and `requires_privilege` for every capability.

### 5.5 Task manager

Long-running operations (discovery, continuous ping, traceroute, port scans, captures, report generation, security assessment) run through one registry.

- `TaskRecord`: `id` (UUID), `kind`, `status` (`queued|running|succeeded|failed|cancelled|timed_out`), `progress` (0–100), `message`, `created_by`, `created_at`, `started_at`, `finished_at`, `result_summary`, `error`.
- `TaskManager.submit(kind, factory, *, user, timeout_s, concurrency_key)` returns immediately with a task ID and starts an `asyncio.Task`.
- Per-kind semaphores: discovery 1, port scan 2, capture 1, diagnostics 4, reports 1, security assessment 1.
- Cancellation uses an `asyncio.Event` passed into the adapter; loops check it between hosts/ports/packets. Subprocess adapters terminate their child process.
- Every state transition emits `task.progress`, `task.completed`, `task.failed`, or `task.cancelled` on the owner's WebSocket topic.
- Tasks are in-memory only; persisted results live in their domain tables. On restart, any `running` monitoring session is marked `interrupted` (not auto-resumed) and the UI offers Resume.

### 5.6 WebSocket hub

- One endpoint `/ws`, authenticated by a first message (`auth`) within 5 seconds; the client key is supplied as a query parameter.
- The hub keeps `connection_id → {session, role, topics, queue, last_seen}`.
- Topic authorization is checked at subscribe time and re-checked on every event (a session may expire mid-stream).
- Backpressure: bounded queue per connection (256 messages). High-frequency metric/packet events drop the oldest frame and emit `stream.dropped`; state-changing events (`alert.created`, `task.completed`) are never dropped.
- Heartbeat: server ping every 20 s; idle connections close after 60 s.
- All mutations remain REST-only. WebSocket messages are read-only notifications and subscriptions.

The complete event catalog is in [`API.md`](API.md#18-websocket-event-specification).

### 5.7 Authentication and centralized RBAC

- **Roles:** `admin`, `standard`, `guest`. Guest is a session role, not a user row.
- **Password hashing:** Argon2id (`time_cost=3`, `memory_cost=65536 KiB`, `parallelism=4`, 16-byte salt, 32-byte hash). Parameters are stored with the hash; rehash on login when they change.
- **Sessions:** 256-bit random token, returned once. Only `SHA-256(token)` is stored. Absolute lifetime 8 hours; idle timeout 30 minutes; guest lifetime 2 hours. Logout revokes the row.
- **Transport:** `Authorization: Bearer <token>` on REST; first-message token on WebSocket. No cookies, so CSRF is not applicable; Origin is still validated for state-changing requests.
- **Login throttling:** per username and per source IP, 5 failures in 5 minutes → 15-minute lockout with exponential backoff; all attempts are recorded in `login_attempts` and audited.
- **First-run setup:** `POST /auth/setup` is accepted only when the `users` table is empty. The insert is guarded by a transaction and a unique `setup_complete` setting so concurrent calls cannot create two admins.
- **Authorization:** a single `require_permission(permission)` dependency resolves the session, checks expiry/revocation/active user, and raises `403` with a stable error code. Routes declare permissions; there is no implicit "authenticated = allowed" path. The permission catalog and matrix are in [`RBAC.md`](RBAC.md).
- **Audit:** login success/failure, logout, setup, user changes, password resets, scan/capture starts, report generation, settings changes, deletions, and permission denials are appended to `audit_logs` with actor snapshot, action, resource, outcome, and request ID.

### 5.8 Background workers

| Worker | Trigger | Responsibility |
| --- | --- | --- |
| `monitoring_worker` | One per running session | Ping tick, throughput sample, 10 s aggregation, alert evaluation, WS publish |
| `alert_worker` | Metric windows + device events | Rule evaluation, dedup/cooldown, state transitions, notification events |
| `retention_worker` | Startup + daily at 03:00 local | Delete expired rows/files in bounded batches, audit counts, checkpoint WAL |
| `watchdog` | Every 5 s | Exit if the Electrobun parent process disappears |

Monitoring and capture tasks are cancelled on shutdown; SQLite is checkpointed before exit.

### 5.9 Concurrency and database rules

- SQLAlchemy 2.x **sync** sessions, used from `def` endpoints (FastAPI threadpool) or `run_in_threadpool` inside `async` services. No async SQLite driver.
- One engine, `pool_size=5`, `max_overflow=5`, `pool_pre_ping=True`, `connect_args={"check_same_thread": False, "timeout": 5}`.
- PRAGMAs on every connection: `journal_mode=WAL`, `synchronous=NORMAL`, `foreign_keys=ON`, `busy_timeout=5000`, `temp_store=MEMORY`, `mmap_size=268435456`.
- High-frequency metrics are buffered in memory and inserted in batches (5 s or 50 rows). Long transactions are forbidden.
- Writes that can contend use `BEGIN IMMEDIATE` with a short retry/jitter loop. The retention worker runs in bounded batches to avoid blocking live writes.
- Expensive networking never runs on the event loop: subprocess I/O is async, raw-socket/Scapy work runs in a bounded thread pool, and parsing large capture files runs in a worker thread.

---

## 6. Frontend architecture

### 6.1 Stack

| Concern | Choice |
| --- | --- |
| UI | React 19 + TypeScript |
| Build | Vite 8, `base: "./"` |
| Styling | TailwindCSS 4 + CSS custom properties (design tokens) |
| Routing | React Router 7, `createHashRouter` (works under `views://`) |
| Server state | TanStack Query 5 |
| Client state | Zustand 5 (auth, UI preferences, live ring buffers) |
| Charts | Recharts 3 |
| Topology | `@xyflow/react` 13 (React Flow) |
| Icons | Material Symbols Rounded (primary), Lucide React (supplement) |
| Fonts | `@fontsource/poppins`, `@fontsource/inter`, `@fontsource/ibm-plex-mono` (bundled, no CDN) |
| Forms/validation | React Hook Form + Zod |
| Unit/component tests | Vitest + React Testing Library + MSW |
| E2E | Playwright (Vite dev server + real test backend; CEF/CDP for the packaged shell where available) |

### 6.2 Application structure

```
web/src/
├── app/
│   ├── main.tsx              # bootstrap validation, providers, router
│   ├── router.tsx            # route table, lazy modules
│   ├── providers.tsx         # QueryClient, Theme, Toast, ErrorBoundary
│   └── guards.tsx            # RequireAuth, RequirePermission, FirstRunRedirect
├── components/
│   ├── layout/               # AppShell, Sidebar, Topbar, PageHeader, RightRail
│   ├── ui/                   # Button, Card, Table, Modal, Tabs, Badge, ...
│   ├── charts/               # LatencyChart, ThroughputChart, HealthGauge, ...
│   └── domain/               # DeviceTable, AlertRow, FindingCard, TaskProgress, ...
├── features/
│   ├── auth/                 # LoginPage, SetupPage, GuestEntry, PasswordChange
│   ├── overview/
│   ├── discovery/
│   ├── monitoring/
│   ├── diagnostics/
│   ├── ports/
│   ├── traffic/
│   ├── security/
│   ├── topology/
│   ├── alerts/
│   ├── reports/
│   ├── history/
│   └── settings/
├── lib/
│   ├── api.ts                # fetch wrapper: base URL, key, bearer, errors, request ID
│   ├── ws.ts                 # reconnecting WebSocket client, topic subscriptions
│   ├── queryKeys.ts          # typed query key factory
│   ├── format.ts             # bytes, rates, latency, timestamps, CIDR
│   └── permissions.ts        # Permission enum mirror + helpers
├── stores/
│   ├── authStore.ts
│   ├── uiStore.ts
│   └── liveStore.ts
├── styles/
│   ├── tokens.css
│   ├── globals.css
│   └── fonts.css
├── types/                    # API DTOs, WS events, bootstrap schema
└── test/                     # setup, MSW handlers, fixtures
```

### 6.3 Routing

| Route | Page | Access |
| --- | --- | --- |
| `/setup` | First-run admin setup | Only when no users exist |
| `/login` | Login + Guest entry | Unauthenticated |
| `/` | Overview | Admin, Standard, Guest |
| `/discovery` | Discovery + device inventory | View: all; run: admin |
| `/monitoring` | Monitoring sessions and charts | View: all; control: admin |
| `/diagnostics` | Diagnostic tools and history | View: all; run: admin |
| `/ports` | Port scanner | View: all; run: admin |
| `/traffic` | Traffic analyzer | View metadata: all; capture/payload: admin |
| `/security` | Security findings | View: all; run/ack: admin |
| `/topology` | Topology graph | View: all; export: admin |
| `/alerts` | Alerts and rules | View: all; manage: admin |
| `/reports` | Report list and generation | View: all; generate/delete: admin |
| `/history` | Unified history | View: all; delete: admin |
| `/settings` | Settings overview | View: all; edit: admin |
| `/settings/users` | User management | Admin only |
| `/settings/audit` | Audit log | Admin only |
| `*` | Not found | All authenticated |

Guards are convenience only; the backend independently enforces every permission.

### 6.4 Data flow

```mermaid
flowchart LR
    UI["React components"] --> Q["TanStack Query"]
    UI --> Z["Zustand (auth/UI/live)"]
    Q --> API["lib/api.ts"]
    Z --> API
    API -->|"REST + Bearer + X-Ocula-Key"| BE["FastAPI"]
    WS["lib/ws.ts"] -->|"subscribe / auth"| BE
    WS -->|"events"| INV["Query invalidation"]
    WS -->|"high-frequency samples"| LIVE["liveStore ring buffer"]
    INV --> Q
    LIVE --> UI
```

- Query defaults: `staleTime: 15_000`, `refetchOnWindowFocus: false`, `retry: 1`, `refetchInterval` only for live snapshots when a WebSocket is unavailable.
- WebSocket events invalidate the smallest relevant query key (for example `alert.created` → `["alerts"]`, `device.updated` → `["devices", id]`).
- High-frequency metrics never enter the query cache; they go to a bounded ring buffer in `liveStore` (last 300 samples per series) and are rendered by chart components.
- The API wrapper attaches the client key and bearer token, maps the standard error envelope to typed errors, and triggers logout on `401` (not on `403`).
- The WebSocket client reconnects with exponential backoff (1 s → 30 s, jitter), re-authenticates, and re-subscribes to the previous topic set. The UI shows a "Live updates paused" banner while disconnected.

### 6.5 Component layers

1. **Primitives** (`components/ui`): accessible, token-driven, no business logic.
2. **Composites** (`components/layout`, `components/charts`): page chrome and data visualization.
3. **Domain components** (`components/domain`): device tables, alert rows, finding cards, task progress.
4. **Feature pages** (`features/*`): query hooks, filters, forms, and composition.

Every feature page must implement four states: loading (skeleton), empty (explanation + primary action if permitted), error (message + retry), and unavailable (capability missing with remedy). No placeholder charts or fabricated rows.

### 6.6 Design system

The visual system, tokens, typography, layout grid, and per-module composition are specified in [`DESIGN.md`](DESIGN.md). In summary:

- Solid black 240 px sidebar; white workspace; soft lavender accents; mint status; thin borders; minimal shadows.
- Poppins headings, Inter body, IBM Plex Mono for IPs, ports, timestamps, and measurements.
- Asymmetric overview: main column (health, performance, interfaces) + right rail (alerts, events, quick actions).
- Material Symbols Rounded as the primary icon system; Lucide only for gaps.
- Desktop-first responsive behavior: three columns ≥ 1440 px, two columns 1100–1439 px, icon-only sidebar < 1100 px.

---

## 7. Target repository structure

```
ocula/
├── AGENTS.md
├── README.md
├── PROJECT_STATUS.md
├── package.json                 # desktop shell + root scripts
├── hutch.config.ts              # Electrobun pin, tasks
├── electrobun.config.ts         # app identity, build, copy, platform options
├── tsconfig.json                # extends .hutch/devkit/tsconfig.json
├── src/
│   ├── bun/
│   │   ├── index.ts             # lifecycle entry point
│   │   ├── window.ts            # BrowserWindow creation, navigation rules
│   │   ├── app-menu.ts
│   │   ├── bootstrap.ts         # preload generation, RPC fallback
│   │   ├── backend/
│   │   │   ├── supervisor.ts
│   │   │   ├── port.ts
│   │   │   ├── health.ts
│   │   │   ├── paths.ts
│   │   │   └── logs.ts
│   │   ├── notifications/
│   │   │   ├── desktop-ws.ts
│   │   │   └── rate-limit.ts
│   │   └── rpc.ts
│   └── shared/
│       ├── rpc-types.ts
│       └── bootstrap-types.ts
├── web/                         # existing Vite app, retained and restructured
│   ├── package.json
│   ├── vite.config.ts
│   ├── index.html
│   ├── public/
│   └── src/                     # see §6.2
├── backend/                     # renamed from app/ in Batch 1
│   ├── pyproject.toml
│   ├── uv.lock
│   ├── alembic.ini
│   ├── alembic/
│   ├── ocula/                   # see §5.2
│   ├── tests/
│   │   ├── conftest.py
│   │   ├── api/
│   │   ├── services/
│   │   ├── net/
│   │   ├── db/
│   │   └── fixtures/
│   └── packaging/
│       └── ocula-backend.spec
├── docs/                        # this batch
├── scripts/
│   ├── build-backend.sh
│   ├── build-backend.ps1
│   ├── build-web.ts
│   └── verify-artifacts.ts
├── assets/
│   ├── icon.png                 # Linux
│   ├── icon.ico                 # Windows
│   └── icon.iconset/            # optional macOS, not shipped
└── .github/workflows/
    ├── ci.yml
    ├── build-linux.yml
    └── build-windows.yml
```

**Current state vs. target:** the repository currently contains `app/` (a uv hello-world scaffold) and `web/` (a Vite React starter). Batch 1 renames `app/` to `backend/`, adds the Electrobun shell, and replaces the starter UI. No existing working functionality is discarded.

---

## 8. Cross-cutting conventions

| Concern | Convention |
| --- | --- |
| Time | UTC everywhere in storage and APIs, ISO-8601 with `Z`; the UI localizes for display. |
| IDs | Integer primary keys in SQLite and URLs; task IDs are UUIDv4; session tokens are opaque random strings. |
| Naming | `snake_case` in JSON, Python, and SQL; `camelCase` only in TypeScript variables/types. |
| Pagination | `page`/`page_size` (max 200) with `{items, total, page, page_size, pages}`; high-volume history uses a `cursor` (`before` timestamp + id). |
| Errors | Stable envelope `{error: {code, message, details, request_id}}`; no stack traces or internal paths in responses. |
| Logging | structlog JSON in production, pretty console in dev; request ID on every line; secrets and tokens redacted. |
| Config | Environment variables + CLI flags, validated by pydantic-settings; no secrets in the database or logs. |
| Feature flags | Capability report, not build-time flags; unavailable features return `409 feature_unavailable` with a remedy. |
| Versioning | API prefix `/api/v1`; WebSocket event names are versioned by additive change only. |
| Documentation | Every endpoint and event in `API.md`; every table in `DATABASE.md`; every permission in `RBAC.md`. |

---

## 9. Build and development workflow

### 9.1 Prerequisites

- Bun 1.4+ (Hutch provides its own pinned Bun for builds).
- Hutch 0.30.0+ (`curl -fsSL https://hutch.blackboard.sh/hutch/install.sh | sh`).
- Python 3.12–3.14 and `uv`.
- Node 22+ (for Vite/Playwright tooling; Bun can also run the scripts).
- Linux runtime: GTK 3, WebKitGTK 4.1, Ayatana AppIndicator, librsvg.
- Optional networking tools: TShark/dumpcap, Npcap (Windows), traceroute.

### 9.2 Development loop

```bash
# terminal 1 — backend (fixed dev port, dev client key)
cd backend
uv run python -m ocula --dev --port 8765

# terminal 2 — Vite HMR + Electrobun shell
hutch run dev:hmr
```

`hutch run dev:hmr` starts Vite on 5173 and launches Electrobun in development mode. The main process loads `http://localhost:5173` instead of `views://mainview/index.html`. The backend is spawned by the supervisor in both modes; in development it uses the local virtual environment.

### 9.3 Production build

```bash
scripts/build-backend.sh          # or .ps1 on Windows
scripts/build-web.ts
hutch electrobun build --env=stable
```

Artifacts land in `artifacts/`. Both builds are performed on native runners; no cross-compilation.

### 9.4 Testing strategy (summary)

| Layer | Tool | Scope |
| --- | --- | --- |
| Backend unit | Pytest | Services, adapters (with fakes), scoring, validation, retention |
| Backend API | Pytest + HTTPX `ASGITransport` | Auth, RBAC, CRUD, error envelopes, WebSocket handshake |
| Database | Pytest + temp SQLite | Alembic upgrade from empty, constraints, cascades, retention |
| Frontend unit | Vitest + RTL | Primitives, permission visibility, formatters, guards |
| Frontend integration | Vitest + MSW | Feature pages with mocked API/WS |
| E2E (web) | Playwright | Login, guest, module flows against a real test backend |
| E2E (desktop) | Playwright + CEF CDP, plus a lifecycle harness | Window load, backend supervision, notification stub, quit cleanup |

Network tests use loopback and local test servers only. Tests must never scan public networks or capture unrelated traffic.

---

## 10. Architecture decisions

| ID | Decision | Alternatives considered | Consequence |
| --- | --- | --- | --- |
| AD-01 | Bun main process, Electrobun 2.0.x (pinned `2.0.7`) | Cottontail; Electron | Stable runtime and official support; pin the release. |
| AD-02 | Vite builds the UI; Electrobun copies it to `views/mainview` | Hutch `build.views` bundling of React; serving UI from FastAPI | Full Vite ecosystem; requires a pre-build step and `base: "./"`. |
| AD-03 | `views://` custom scheme for production UI | Loopback static server; FastAPI-served UI | Keeps UI independent of backend; custom-scheme CORS must be validated in Batch 1. Fallback documented. |
| AD-04 | Inline preload bootstrap for port/key | Query string; runtime JSON file; RPC-only | No hash conflict, no disk secret; requires preload support validation. RPC fallback exists. |
| AD-05 | Bearer session tokens, no cookies | HttpOnly cookies | Works across `views://` → `http://127.0.0.1`; avoids SameSite/Secure problems; token lives in memory/sessionStorage. |
| AD-06 | Sync SQLAlchemy + threadpool | Async SQLAlchemy + aiosqlite | Simpler, mature, predictable; networking remains async. |
| AD-07 | PyInstaller one-folder backend | One-file; embedded Python; require system Python | Fast startup, fewer AV issues, offline; larger install (~80–150 MB). |
| AD-08 | System TShark/dumpcap, not bundled | Bundle Wireshark/TShark | Avoids GPL/size/licensing complexity; requires detection and a clear unavailable state. |
| AD-09 | Two-process capture (dumpcap file + tshark live) | Single tshark process | Enables live metadata and a durable pcapng; doubles capture overhead; fallback to Scapy. |
| AD-10 | HashRouter | BrowserRouter; memory router | Deep links work under `views://`; no server rewrite rules. |
| AD-11 | React Flow with deterministic radial layout | Dagre/ELK; force simulation | No invented links; stable layout without extra graph-layout dependencies. |
| AD-12 | ReportLab PDF rendering | WeasyPrint/HTML-to-PDF | Pure-Python packaging; less typographic freedom; charts drawn as vectors. |
| AD-13 | Guest = ephemeral DB session, no user row | In-memory guest flag; anonymous requests | Auditable, expiring, and consistent with RBAC; cleanup job required. |
| AD-14 | Monitoring sessions are not auto-resumed after restart | Auto-resume | Avoids surprise network traffic; UI offers Resume. |

---

## 11. Non-functional targets

| Attribute | Target |
| --- | --- |
| Cold start (packaged, warm OS cache) | Window visible < 2 s; backend ready < 3 s; first dashboard data < 5 s |
| Idle memory | Electrobun shell < 150 MB; backend < 200 MB (excluding capture buffers) |
| Monitoring interval | Minimum 1 s; default 5 s; metric write batch every 5 s |
| API latency (local, non-network) | p95 < 150 ms for list endpoints with 100 rows |
| WebSocket throughput | 50 events/s sustained per client; metric frames coalesced |
| Database size | < 500 MB for 90 days at default intervals on a /24 network; retention enforces the bound |
| Capture limits | Default max 10 min, 100k packets, 200 MB; configurable within hard caps |
| Scan limits | Default max /24 (256 hosts), 4096 ports per scan, concurrency 200 |
| Accessibility | WCAG 2.1 AA for contrast, focus, keyboard navigation, and labels |
| Offline | 100% of features that do not inherently require a network target |

---

## 12. Batch 0 validation checklist

- [x] Repository inspected; current state recorded in `PROJECT_STATUS.md`.
- [x] Electrobun 2.x/Hutch documentation reviewed (initialization, build config, views, paths, notifications, packaging, cross-platform).
- [x] Process topology, supervision, bootstrap, and notification paths defined.
- [x] FastAPI module and service boundaries defined.
- [x] Complete SQLite schema and ERD defined.
- [x] REST and WebSocket contracts defined.
- [x] Admin/Standard/Guest permission matrix defined.
- [x] Platform compatibility and dependency list defined.
- [x] Security assessment and risk register defined.
- [x] Eight-batch roadmap defined.
- [x] Target directory structure defined.
- [ ] Electrobun custom-scheme CORS and inline preload validated in a spike (Batch 1, blocking).
- [ ] Reference screenshot obtained or confirmed unnecessary (open question).

---

## 13. Definition of done for the architecture

The architecture is considered implemented when:

1. `hutch run dev` launches the shell, spawns the backend, and loads the React UI.
2. The UI receives a valid bootstrap object and calls `/health` successfully.
3. The backend rejects requests without the client key and without a session.
4. The initial Alembic migration creates the full schema on an empty database.
5. Admin, Standard, and Guest sessions can be created and enforced.
6. The packaged Linux and Windows builds contain the backend and UI and start offline.
7. A real discovery run, monitoring session, diagnostic, port scan, and packet capture work on a controlled network.
8. Retention, reports, and notifications operate against real data.

---

## 14. Open questions

| # | Question | Current position |
| --- | --- | --- |
| 1 | The EcoLearn screenshot referenced by the specification is not in the repository. | Use `ecolearn-dashboard-spec.md` as the authoritative visual description. If the image is supplied later, reconcile spacing and composition before Batch 2 UI work. |
| 2 | Should Standard/Guest see Traffic Analyzer packet payloads and raw capture downloads? | Decision: they may see capture metadata and protocol summaries; raw packets/files are Admin-only. Documented in `RBAC.md`; easy to widen via the permission catalog. |
| 3 | Should TShark be bundled for a zero-install capture experience? | Decision: no. Detect and guide; Scapy fallback. Revisit only if the course requires a single installer with capture included. |
| 4 | Should public IP targets be scannable? | Decision: deny by default; Admin can enable `allow_public_targets` with an explicit confirmation and audit entry. |
| 5 | Is Windows ARM64 in scope? | Best effort. x64 is the delivery target; ARM64 builds only if a native runner is available. |
| 6 | Python version for release builds | Develop on 3.14 if available; package on 3.13 for the broadest wheel coverage. Both satisfy `>=3.12`. |
| 7 | Is the desktop E2E path (CEF remote debugging + Playwright CDP) acceptable? | Proposed; validate in Batch 1 and finalize in Batch 8. Fallback: Playwright against Vite + real backend, plus a shell lifecycle harness. |
| 8 | Should monitoring auto-resume after an app restart? | Decision: no; mark `interrupted` and offer Resume. Revisit if the course demo expects continuity. |
