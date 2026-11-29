# Ocula — Implementation Roadmap

> **Status:** Batch 0 complete; Batch 1 is next.
> **Rule:** a batch is complete only when its exit criteria are verified and `PROJECT_STATUS.md` is updated. No batch starts before the previous batch's exit criteria are met.
> **Last updated:** 2026-11-29

---

## 1. Batch model

Each batch is a vertical slice with the same internal order:

1. **Schema** — models, Alembic migration, repository.
2. **Service** — business logic and adapters, unit-testable without HTTP.
3. **API** — routes, schemas, permissions, errors, WebSocket events.
4. **UI** — feature page, components, states (loading/empty/error/unavailable).
5. **Tests** — backend unit + API, frontend unit, and the relevant E2E path.
6. **Verification** — run tests, build the frontend, start the backend, exercise the integration.
7. **Record** — update `PROJECT_STATUS.md`, note limitations, commit on a batch branch.

A batch may ship a module in a reduced but **real** form (for example, discovery without NDP when IPv6 is unavailable). It may never ship a mock, a fake data source, or a control that does nothing.

---

## 2. Batch 0 — Architecture and project structure ✅

**Goal:** fix the implementation architecture before writing feature code.

| Deliverable | Status |
| --- | --- |
| `docs/ARCHITECTURE.md` — process topology, supervision, module boundaries, adapters, task manager, WS hub, repo tree | ✅ |
| `docs/DATABASE.md` — ERD, table dictionary, indexes, retention, migrations | ✅ |
| `docs/API.md` — REST contract, WebSocket contract, error model | ✅ |
| `docs/RBAC.md` — permission catalog, role matrix, enforcement, test matrix | ✅ |
| `docs/DESIGN.md` — tokens, shell, components, twelve module layouts | ✅ |
| `docs/PLATFORM.md` — compatibility matrix, dependencies, packaging | ✅ |
| `docs/SECURITY.md` — threat model, controls, residual risks | ✅ |
| `docs/ROADMAP.md` — this document | ✅ |
| `PROJECT_STATUS.md` updated | ✅ |

**Exit criteria:** all documents exist, are internally consistent, and the target directory structure and contracts are unambiguous. **Met.**

**Not included:** any scaffolding, dependency installation, or feature code. Those start in Batch 1.

---

## 3. Batch 1 — Foundation and desktop shell

**Goal:** the application launches through Electrobun, supervises a real FastAPI backend, migrates a real database, and renders the React shell.

### Work

| Area | Work |
| --- | --- |
| Repository | Rename `app/` → `backend/`; keep `web/`; add `src/bun`, `docs`, `scripts`, `assets`; root `package.json`, `tsconfig.json` |
| Desktop | `hutch electrobun init`; `hutch.config.ts` pinning Electrobun `2.0.7`; `electrobun.config.ts` with `app`, `build.bun.entrypoint`, `build.copy`; Bun main process; window creation; app menu; single-instance lock |
| Supervision | `backend/supervisor.ts`: ephemeral port selection, spawn, `/health` polling, restart with backoff, shutdown, orphan watchdog |
| Bootstrap | Inline preload injecting `window.__OCULA_BOOTSTRAP__`; Zod validation; minimal RPC fallback (`getBootstrap`, `openLogsFolder`) |
| Backend | `ocula/__main__.py`, `main.py`, `create_app`, config, logging, error envelope, `/health`, `/version`, CORS, client-key middleware |
| Database | Engine with PRAGMAs, declarative base, Alembic baseline with the full Batch 0 schema, programmatic upgrade on startup, seed defaults |
| Frontend | Vite config (`base: "./"`, aliases, Tailwind 4 plugin, dev proxy); design tokens; fonts and Material Symbols; `HashRouter`; `AppShell` (sidebar, topbar, content); placeholder pages for all 12 modules; error boundary; API/WS client skeletons |
| CI | `ci.yml`: backend lint + tests, frontend typecheck + build, artifact presence check |

### Exit criteria

- [ ] `hutch run dev` opens the shell and spawns the backend; the window shows the Ocula shell, not a starter template.
- [ ] `GET /health` returns ready from the webview via the bootstrap URL.
- [ ] A fresh database is created and migrated to head; a second launch does not re-run migrations.
- [ ] Requests without `X-Ocula-Key` are rejected.
- [ ] Quit terminates the backend; no orphan process remains; restart works.
- [ ] `bun run build` (web) succeeds with no CDN references in the output.
- [ ] The Linux and Windows build commands are documented and at least the host platform build is exercised.
- [ ] **Spike result recorded:** does `views://mainview` → `http://127.0.0.1:<port>` work with the chosen CORS/Origin settings on WebKitGTK (and WebView2 if available)? If not, activate the documented fallback (serve the UI from a loopback static route or allow `Origin: null` with the key).

### Risks specific to this batch

Electrobun 2.x API drift, `views://` origin behavior, preload execution timing, PyInstaller not yet needed but its hidden-import list must be sketched. Hutch is not installed in the current environment and must be installed before the smoke test.

---

## 4. Batch 2 — Authentication, RBAC, and shell UI

**Goal:** Admin, Standard, and Guest work end to end, enforced by the backend.

### Work

| Area | Work |
| --- | --- |
| Backend | `users`, `auth_sessions`, `login_attempts` models; Argon2id; token issue/verify/revoke; setup, login, guest, logout, me, password change; throttling; `require_permission`; permission catalog; audit service; user management routes; session cleanup |
| WebSocket | `/ws` upgrade with key; first-message auth; topic authorization skeleton; heartbeat |
| Frontend | Setup wizard, login page (split layout), guest entry; auth store; token handling; route guards; `PermissionGate`; sidebar user block and guest badge; topbar user menu; change-password modal; users settings page; audit page |
| Tests | Auth API tests, RBAC matrix tests (Admin/Standard/Guest × every route), WebSocket auth tests, frontend visibility tests |

### Exit criteria

- [ ] First run shows setup; after setup, setup returns `409`.
- [ ] Login works; 5 failures lock the account; lockout returns `429` with `retry_after_s`.
- [ ] Guest entry creates a read-only session and shows the guest badge.
- [ ] Standard and Guest receive `403` from every mutating endpoint (table-driven test).
- [ ] A deactivated user's existing session is rejected immediately.
- [ ] Logout revokes the session; the WebSocket closes with `4401` when a session is revoked.
- [ ] Audit rows exist for login, logout, setup, denial, and user changes.
- [ ] No default credentials exist anywhere in the repository.

---

## 5. Batch 3 — Network foundation and Overview

**Goal:** real host/interface data, a transparent health score, and the Overview dashboard.

### Work

| Area | Work |
| --- | --- |
| Networking | `capabilities.py`, `interfaces.py` (psutil + `ip -j` / `Get-NetIPAddress`), routes, DNS servers; capability report |
| Backend | `/system/info`, `/system/capabilities`, `/interfaces`, `/overview`, `/overview/health`, `/overview/timeline`, `/overview/activity`; health engine with weighted components and unavailable-metric redistribution; throughput sampler; event writer |
| Frontend | Overview page: quick-access tiles, health card with component bars, performance chart, interface cards, right rail (alerts, live session, event timeline, capture library, system status); capability notices; storage widget in settings |
| Tests | Capability detection with fake OS adapters, health scoring table tests (including unavailable metrics), interface parsing fixtures from real Linux/Windows output |

### Exit criteria

- [ ] The Overview shows the real hostname, addresses, gateway, DNS, and interface list of the machine.
- [ ] The health score matches the documented formula and redistributes weight when a metric is unavailable.
- [ ] Throughput reflects real interface counters.
- [ ] Unavailable capabilities (no TShark, no raw sockets) appear as explicit notices with remedies.
- [ ] The dashboard has correct loading, empty, and error states with no fabricated data.

---

## 6. Batch 4 — Discovery and Topology

**Goal:** discover real devices on a controlled network and visualize only observed relationships.

### Work

| Area | Work |
| --- | --- |
| Networking | `ping.py` (system + Scapy), `neighbors.py` (ARP/NDP), `oui.py` (offline `manuf.txt`), hostname resolution, duplicate-IP detection |
| Backend | Discovery session lifecycle + task; device upsert; `discovery_session_devices`; device CRUD/archive; CSV export; topology projection (`default_route`, `observed_l2`, `self`) |
| Frontend | Discovery page (form, progress, device table, filters, drawer, duplicate warnings, CSV); Topology page (React Flow, radial layout, node/edge legend, detail drawer, export) |
| Tests | Discovery against a loopback/local test subnet, ARP/NDP parser fixtures, device identity rules, duplicate detection, topology edge rules (no invented links) |

### Exit criteria

- [ ] A discovery run on the local test subnet finds real hosts with IP, MAC, vendor, and hostname where resolvable.
- [ ] Devices persist across runs; first-seen/last-seen update; duplicates are flagged.
- [ ] Missing ARP/ICMP privilege produces a capability notice and, where possible, the ICMP/neighbor-table fallback.
- [ ] Topology shows only the self node, the gateway, and observed same-subnet devices; no inferred switches or physical links.
- [ ] CSV export contains the real inventory.

---

## 7. Batch 5 — Monitoring and Alerts

**Goal:** continuous real monitoring with live WebSocket updates and a working alert engine.

### Work

| Area | Work |
| --- | --- |
| Backend | Monitoring session lifecycle; monitoring worker (ping tick, aggregation window, interface sampling); `performance_metrics`, `interface_metrics`; live snapshot; alert rules seed; alert engine (dedup, cooldown, lifecycle); `notification_log`; desktop WS channel |
| WebSocket | `monitoring:{id}` metrics/status, `alerts`, `overview`, `health`, `desktop.notification` |
| Desktop | Main process `/ws/desktop` client + `Utils.showNotification` + notification rate limit |
| Frontend | Monitoring page (session list, stat tiles, latency/loss/jitter/throughput charts, live status, controls); Alerts page (tabs, filters, acknowledge/resolve, rules panel); live store ring buffers; "Live updates paused" state |
| Tests | Aggregation math (RTT, jitter, loss), alert threshold/cooldown tests, WS backpressure tests, notification dedup tests, session restart policy |

### Exit criteria

- [ ] A monitoring session produces real samples and charts over at least 10 minutes.
- [ ] RTT, loss, jitter, and throughput match an independent check (system ping / interface counters).
- [ ] Alerts trigger on real threshold breaches, respect cooldowns, and are acknowledged by Admin only.
- [ ] A native OS notification fires for a test alert; a reconnect does not duplicate it.
- [ ] Interrupted sessions are marked `interrupted` after restart, not auto-resumed.
- [ ] WebSocket reconnect and re-subscription work without duplicate or missed critical events.

---

## 8. Batch 6 — Diagnostics and Port Scanner

**Goal:** every diagnostic tool and a real TCP/UDP scanner with task progress.

### Work

| Area | Work |
| --- | --- |
| Networking | `traceroute.py` (system + Scapy), `dns.py`, `tcp.py`, `udp.py`, `mtu.py`, `subnet.py`, table readers (ARP/NDP/routes/interfaces), firewall detection |
| Backend | Task manager (registry, semaphores, cancellation, timeouts); diagnostics routes; diagnostic result persistence; port scan service + results; exports |
| Frontend | Diagnostics workspace (tool cards, forms, result renderers, history); Port Scanner (form, common ports, results table, progress, history, risk hints) |
| Tests | Adapter tests with recorded fixtures, subnet calculator property tests (IPv4/IPv6), scan against a local test server, cancellation and timeout tests |

### Exit criteria

- [ ] Ping, continuous ping, traceroute, DNS, reverse DNS, ARP/neighbor/routing tables, interface config, TCP, UDP, MTU, and both subnet calculators work against real targets or report a precise unavailability reason.
- [ ] Port scan against a controlled host returns correct open/closed/filtered states and real banners.
- [ ] Scans can be cancelled; timeouts are enforced; concurrency limits hold.
- [ ] Diagnostic and scan history persists and is filterable.
- [ ] Standard/Guest can view history and calculators but cannot run network operations.

---

## 9. Batch 7 — Traffic, Security, Reports, History, Settings

**Goal:** complete the remaining modules and the report/retention pipeline.

### Work

| Area | Work |
| --- | --- |
| Capture | `CaptureEngine` protocol; TShark/dumpcap engine; Scapy fallback; live packet stream; protocol stats; packet page reads; file lifecycle |
| Security | Rule engine over devices, scans, captures, metrics, firewall; findings with severity + confidence; recommendations; history |
| Reports | Data collectors per report type; ReportLab PDF; CSV/JSON/TXT; pinned reports; download |
| History | Unified query across all operational tables; filters; cursor pagination; deletion rules |
| Settings | Network, ping, monitoring, alerts, capture, retention, dependencies, storage, backup, export; validation and audit |
| Retention | Daily worker, batched deletes, file deletion, WAL checkpoint, audit |
| Frontend | Traffic page (controls, packet table, detail drawer, protocol donut, history); Security page; Reports page; History page; Settings pages (including users and audit) |
| Tests | Capture fixture parsing, security rule table tests, report content assertions, retention referential-integrity tests, settings validation tests |

### Exit criteria

- [ ] Capture works through TShark or Scapy (or shows the exact missing capability with a remedy).
- [ ] Live packet metadata streams and historical pages read from the capture file.
- [ ] Security findings are derived from real scans/captures and label confidence correctly.
- [ ] A full-network PDF report contains real configuration, devices, performance, scans, findings, alerts, and recommendations, and opens correctly.
- [ ] CSV/JSON/TXT reports contain the same underlying data.
- [ ] History filters and cursor pagination work across all types.
- [ ] Settings changes persist, validate, and are audited; retention deletes expired rows and files without breaking references.

---

## 10. Batch 8 — Hardening, packaging, documentation, delivery

**Goal:** meet the definition of done, produce both platform builds, and finish the academic deliverables.

### Work

| Area | Work |
| --- | --- |
| Packaging | PyInstaller `--onedir` spec per platform; `preBuild`/`postBuild` hooks; `verify-artifacts` script; Windows and Linux artifacts on native runners |
| Hardening | Full security checklist, rate-limit review, path-confinement review, error-envelope review, log redaction test, dependency audit |
| Performance | Cold start, memory, query plans for the top five queries, WS throughput, large-capture handling |
| Tests | Complete backend suite, frontend suite, Playwright web E2E, desktop lifecycle harness, notification test, offline test |
| Documentation | README, installation guide, architecture diagram (final), ERD export, API reference export, permission matrix, networking guide, testing guide, troubleshooting guide |
| Course materials | CCS234 technical report content, presentation outline, demonstration script |
| Release | Version `1.0.0`, `THIRD_PARTY_NOTICES.md`, `build-info.json`, checksums, final `PROJECT_STATUS.md` |

### Exit criteria (definition of done)

- [ ] Launches through Electrobun on Windows and Linux from packaged artifacts.
- [ ] Backend binds only to `127.0.0.1` and is supervised (start, health, restart, shutdown).
- [ ] React UI is bundled locally; the app works with networking disabled (except features that need a target).
- [ ] Admin, Standard, and Guest work; RBAC is enforced by the backend and proven by direct API tests.
- [ ] All twelve modules are implemented with real operations.
- [ ] IPv4 and IPv6 are supported where the platform allows.
- [ ] Packet capture works through TShark or the Scapy fallback.
- [ ] Monitoring is persistent; retention works; reports contain real data.
- [ ] Desktop notifications work.
- [ ] All test suites pass; documentation is complete.

---

## 11. Cross-batch dependencies

```mermaid
flowchart LR
    B0["0 Architecture"] --> B1["1 Foundation + shell"]
    B1 --> B2["2 Auth + RBAC"]
    B1 --> B3["3 Network + Overview"]
    B2 --> B3
    B3 --> B4["4 Discovery + Topology"]
    B3 --> B5["5 Monitoring + Alerts"]
    B2 --> B6["6 Diagnostics + Port scan"]
    B4 --> B6
    B5 --> B7["7 Traffic/Security/Reports/History/Settings"]
    B6 --> B7
    B7 --> B8["8 Hardening + packaging + docs"]
```

- Batch 2 must precede any UI that shows role-dependent actions.
- Batch 3 supplies the capability report that every later module uses for unavailable states.
- Batch 5 supplies the alert engine used by Security findings notifications.
- Batch 7 depends on real data from 3–6; reports generated from empty tables are not acceptance evidence.

---

## 12. Risk register

| ID | Risk | Likelihood | Impact | Mitigation | Batch |
| --- | --- | --- | --- | --- | --- |
| R-01 | Electrobun 2.x API changes between the design pin and implementation | Medium | High | Pin `2.0.7`; validate every API used in Batch 1; keep shell code isolated in `src/bun` | 1 |
| R-02 | `views://` → loopback CORS/Origin behavior differs across WebKitGTK/WebView2 | High | High | Spike in Batch 1; documented fallback to a loopback static UI route or keyed `Origin: null` | 1 |
| R-03 | Hutch not installed / toolchain friction in the dev environment | High | Medium | Install Hutch 0.30.0+ before Batch 1; document the exact commands; verify `hutch electrobun config` | 1 |
| R-04 | PyInstaller hidden imports or data files missing | Medium | High | Explicit spec, smoke test the frozen backend in Batch 1 and again in 8; startup self-check for migrations and data files | 1, 8 |
| R-05 | Raw-socket features unavailable without privilege | High | Medium | Capability detection, system-tool fallbacks, clear remedies, non-privileged test strategy | 3–6 |
| R-06 | TShark absent or licensing/packaging concerns | High | Medium | Do not bundle; detect; Scapy fallback; document installation | 7 |
| R-07 | SQLite write contention during monitoring + capture | Medium | Medium | WAL, batching, short transactions, `BEGIN IMMEDIATE` retry, retention in bounded batches | 3, 5, 7 |
| R-08 | WebSocket reconnection/auth bugs cause silent data loss | Medium | Medium | Explicit close codes, re-auth + re-subscribe, `stream.dropped` handling, critical events never dropped | 2, 5 |
| R-09 | IPv6 behavior varies by OS and network | High | Medium | Passive NDP first, optional active probes, per-capability flags, explicit unavailable state | 4 |
| R-10 | Scope creep across twelve modules | High | High | Batch exit criteria, vertical slices, real-but-reduced shipping allowed, no mocks | all |
| R-11 | Cross-platform builds cannot be produced on one machine | Certain | Medium | Native CI runners per OS; document the limitation for the demo | 8 |
| R-12 | PDF chart/report rendering quality with ReportLab | Medium | Low | Vector drawing helpers, template tests, visual check in Batch 7 | 7 |
| R-13 | First-run setup race or double admin | Low | High | Single transaction + `setup_complete`, unique username, concurrency test | 2 |
| R-14 | Local API abuse (CSRF/DNS rebinding/local process) | Low | High | Client key, Origin/Host validation, no cookies, rate limits, security tests | 2, 8 |
| R-15 | Desktop notification permissions differ by OS | Medium | Low | Test notification action, graceful fallback to in-app alerts, document OS settings | 5, 8 |
| R-16 | Performance regressions with large history | Medium | Medium | Indexes, cursor pagination, retention, query-plan checks, virtualized tables | 7, 8 |
| R-17 | Demo environment lacks a controlled network | Medium | Medium | Loopback test servers, fixtures, and a documented local test topology | 4–8 |
| R-18 | Time overrun on Batch 7 (five modules at once) | Medium | High | Split internally into capture → security → reports → history → settings; ship in that order | 7 |

---

## 13. Branch and commit policy

- `main` is the integration branch and must always build.
- Each batch uses a dedicated branch: `batch-1-foundation`, `batch-2-auth`, …, `batch-8-release`.
- Commits are scoped (`backend: add session repository`, `web: add overview health card`), not giant dumps.
- A batch branch merges to `main` only after its exit criteria are verified.
- `PROJECT_STATUS.md` is updated on the batch branch before merge.

---

## 14. Progress tracking

`PROJECT_STATUS.md` is the single source of truth for:

- current batch and branch;
- completed functionality (verified, with the command or test that proves it);
- known limitations and unverified items;
- environment prerequisites still missing;
- next actions.

A feature is listed as complete only when it has a passing test or a recorded manual verification against real data. Design documents alone do not count as implemented functionality.
