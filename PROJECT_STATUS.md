# Ocula — Project Status

> **Last updated:** 2026-11-29
> **Current branch:** `batch-0-architecture`
> **Current batch:** Batch 0 — Architecture and project structure — **complete**
> **Next batch:** Batch 1 — Foundation and desktop shell

---

## 1. Summary

Ocula is a local-first desktop network intelligence and diagnostics suite (Electrobun + React + FastAPI). The repository is at the end of **Batch 0**: the full implementation architecture has been designed and documented. **No feature code has been written yet** — the only code in the repository is the original scaffolding.

| Area | State |
| --- | --- |
| Architecture and contracts | **Complete** (design documents) |
| Desktop shell (Electrobun) | Not started |
| Backend (FastAPI) | Not started (scaffold only) |
| Database and migrations | Designed; not implemented |
| Frontend | Starter Vite template only |
| Packaging | Designed; not implemented |
| Tests | None yet |

---

## 2. Repository state

| Path | State | Notes |
| --- | --- | --- |
| `AGENTS.md` | Present | Authoritative master specification |
| `ecolearn-dashboard-spec.md` | Present | Visual reference description (the referenced screenshot image is not in the repo) |
| `PROJECT_STATUS.md` | Present | This file |
| `README.md` | Placeholder | One-line placeholder; expanded in Batch 8 (basic usage notes added in Batch 1) |
| `app/` | Scaffold | `uv` hello-world (`main.py`, `pyproject.toml`, `.python-version` = 3.14). To be renamed `backend/` in Batch 1. |
| `web/` | Scaffold | Vite + React + TypeScript starter. To be restructured in Batch 1. |
| `docs/` | **New** | Batch 0 architecture documents (see §3) |

### Git

- `main` contains the initial scaffold and the specification commits.
- Batch 0 work is on `batch-0-architecture`.
- Per the operating procedure, batches are committed on separate branches and merged to `main` only when verified.

---

## 3. Batch 0 deliverables (complete)

| Document | Contents | Status |
| --- | --- | --- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System context, trust boundaries, desktop lifecycle and backend supervision, bootstrap/IPC, notifications, backend layering and services, networking adapters, task manager, WebSocket hub, frontend architecture, target repo tree, decisions, NFR targets | ✅ |
| [`docs/DATABASE.md`](docs/DATABASE.md) | ERD, 25-table dictionary, indexes, invariants, retention matrix, migration and backup strategy, volume estimates | ✅ |
| [`docs/API.md`](docs/API.md) | REST contract for every module, error envelope, pagination, async task model, full WebSocket topic/event catalog, limits and close codes | ✅ |
| [`docs/RBAC.md`](docs/RBAC.md) | Role definitions, 33-permission catalog, Admin/Standard/Guest matrix, enforcement points, permission-to-endpoint map, test matrix | ✅ |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Design tokens, typography, shell (sidebar/topbar/right rail), component inventory, per-module layouts, states, accessibility, anti-patterns | ✅ |
| [`docs/PLATFORM.md`](docs/PLATFORM.md) | Windows/Linux support policy, capability matrix, verified dev environment, dependency list with versions, privilege model, packaging pipeline, verification checklist | ✅ |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Objectives, assets, actors, STRIDE threat model, local API protection, auth, authorization, network-operation safety, subprocess/filesystem safety, logging, data at rest, audit, supply chain, residual risks, test checklist | ✅ |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Eight batches with work items and exit criteria, dependency graph, 18-item risk register, branch policy | ✅ |

### Key architectural decisions (summary)

- **Electrobun 2.0.7** (pinned) with **Hutch 0.30.0+**, Bun main process.
- **Vite** builds the UI; Electrobun copies `web/dist` → `views/mainview`, loaded as `views://mainview/index.html`; `HashRouter` and `base: "./"`.
- **FastAPI** on `127.0.0.1` with an ephemeral port chosen by the supervisor; `/health` readiness; restart with backoff; orphan watchdog.
- **Bootstrap** via inline preload (`window.__OCULA_BOOTSTRAP__`) with API base URL and a per-run 256-bit client key; RPC fallback.
- **Bearer session tokens** (no cookies); client key on every request; Origin/Host validation.
- **Sync SQLAlchemy 2.x** + SQLite WAL; Alembic migrations; batched metric writes.
- **Single WebSocket** `/ws` with first-message auth and server-side topic ACL; a service-only `/ws/desktop` channel for native notifications.
- **PyInstaller one-folder** backend bundle; TShark detected (not bundled) with Scapy fallback.
- **ReportLab** for PDF; CSV/JSON/TXT native.
- **Health score** weighted across six components with unavailable-metric weight redistribution.

---

## 4. Verified environment (2026-11-29)

| Item | Result |
| --- | --- |
| OS | Ubuntu 24.04 LTS x64 |
| Python | 3.14.6 system, 3.14.7 venv |
| `uv` | 0.11.21 |
| Node | 26.3.0 |
| Bun | 1.3.14 |
| Hutch | **not installed** |
| `tshark` / `dumpcap` | **not installed** |
| `traceroute`, `dig`, `nslookup`, `arp` | **not installed** |
| `ip`, `ping`, `ping6`, `ss` | present |
| Network | `eth0` `172.25.20.70/20`, gateway `172.25.16.1` |
| Passwordless sudo | **not available** |
| Web scaffold build | ✅ verified — `bun run build` (tsc 7.0.2 + Vite 8.4.0) produced `web/dist` in 1.7 s |
| Backend scaffold run | ✅ verified — `app/.venv/bin/python main.py` prints `Hello from app!`, exit 0 |

Implications: dnspython is mandatory; traceroute needs a Scapy fallback; capture and raw-socket discovery are unavailable unprivileged in this environment and must be verified on a machine with capture rights (Batch 8).

---

## 5. What is *not* done

- No Electrobun shell, no `hutch.config.ts` / `electrobun.config.ts`.
- No FastAPI application, routes, models, migrations, or services.
- No real frontend beyond the Vite starter.
- No database file or schema in code.
- No packaging scripts, CI workflows, or installers.
- No tests.
- No implementation of any of the twelve modules.
- No reference screenshot image; the written spec is the current visual authority.

**Nothing in this status file claims verified functionality beyond the documents listed in §3.**

---

## 6. Next actions (Batch 1)

1. Install Hutch 0.30.0+ (`curl -fsSL https://hutch.blackboard.sh/hutch/install.sh | sh`) and verify `hutch --version`.
2. Create branch `batch-1-foundation`.
3. Rename `app/` → `backend/`; restructure the Python project into the `ocula` package layout; add `pyproject.toml` dependencies and `uv.lock`.
4. Initialize Electrobun (`hutch electrobun init` or manual config) with the pinned `2.0.7` release; add `src/bun` lifecycle, window, menu, supervisor, bootstrap, and RPC.
5. Implement the backend skeleton: config, logging, error envelope, client-key middleware, CORS, `/health`, `/version`, SQLite engine + PRAGMAs, Alembic baseline for the full schema, startup migration, seed.
6. Restructure `web/`: Vite `base: "./"`, Tailwind 4, design tokens, bundled fonts and Material Symbols, `HashRouter`, `AppShell`, placeholder module pages, API/WS client skeletons.
7. Run the **custom-scheme CORS/preload spike** and record the result; activate the fallback if needed.
8. Verify: shell launches, backend healthy, database migrated, key enforcement works, quit leaves no orphan.
9. Update this file, then merge `batch-1-foundation` to `main`.

---

## 7. Known limitations and open questions

| # | Item | Current position |
| --- | --- | --- |
| 1 | The EcoLearn screenshot is not in the repository | `ecolearn-dashboard-spec.md` is the authority; reconcile if the image is supplied |
| 2 | `views://` CORS/Origin behavior is unverified | Blocking spike in Batch 1; documented fallback exists |
| 3 | Raw capture/ARP unavailable in the current dev environment | Capability detection + fallbacks; real verification in Batch 8 on a privileged machine |
| 4 | TShark is not bundled | Deliberate; detected at runtime with a Scapy fallback |
| 5 | Windows build cannot be produced on this Linux machine | Native CI runner required; documented |
| 6 | Encryption at rest is not implemented | Not claimed; relies on OS user-profile protection |
| 7 | Python version for release builds | Develop on 3.14; package on 3.13 if wheel coverage requires it |
| 8 | Desktop E2E approach (CEF/CDP + Playwright) | Proposed; validated in Batch 1 and finalized in Batch 8 |
| 9 | Monitoring auto-resume after restart | Not auto-resumed; sessions marked `interrupted` with a Resume action |
| 10 | Standard/Guest visibility of capture metadata | Metadata and stats visible; raw payloads Admin-only |
