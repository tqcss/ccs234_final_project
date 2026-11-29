# Ocula — Security Design and Assessment

> **Status:** Batch 0 — security architecture and initial assessment.
> **Scope:** the desktop shell, the loopback FastAPI backend, the webview UI, the SQLite database, capture/report files, and OS interactions.
> **Last updated:** 2026-11-29

---

## 1. Security objectives

| # | Objective | Why it matters |
| --- | --- | --- |
| S1 | Only the Ocula webview can call the Ocula API | The API can scan, capture, and read local network data; a random web page or another local process must not be able to drive it. |
| S2 | Authorization is enforced by the backend | Hiding buttons is not a control. Standard and Guest must be unable to mutate anything even with a hand-crafted request. |
| S3 | Credentials and tokens are never exposed | Passwords, session tokens, and the per-run client key must not appear in logs, URLs, disk, or error messages. |
| S4 | Network operations cannot be turned into a general-purpose attack tool | Ocula performs authorized diagnostics on user-chosen targets; it must not become an exploit framework or a proxy for arbitrary commands. |
| S5 | Local data stays local and protected | The database and capture files can contain sensitive network metadata; they must not be readable by other users on the machine. |
| S6 | The app degrades safely | A missing dependency, denied privilege, or crashed backend must not fail open or corrupt data. |
| S7 | Every sensitive action is auditable | Admin actions, denials, and destructive operations must be traceable. |

---

## 2. Assets

| Asset | Sensitivity | Location |
| --- | --- | --- |
| Admin password hash | High | `ocula.db` → `users.password_hash` (Argon2id) |
| Session tokens | High | In memory + `sessionStorage` in the webview; only `SHA-256(token)` in `auth_sessions` |
| Per-run client key | High | Main-process memory; injected into the webview via preload; never persisted |
| Network inventory (devices, MACs, vendors) | Medium | `ocula.db` |
| Captured packet files | **High** (may contain credentials, personal data, third-party traffic) | `userData/captures/*.pcapng` |
| Diagnostic results, banners | Medium | `ocula.db` |
| Security findings | Medium | `ocula.db` |
| Reports | Medium | `userData/reports/*` |
| Audit log | Medium | `ocula.db` |
| Application settings | Low–Medium | `ocula.db` |
| Logs | Medium (paths, targets, errors) | `userLogs/backend.log` |

---

## 3. Actors and trust boundaries

| Actor | Trust | Capabilities |
| --- | --- | --- |
| Local user (OS session owner) | Trusted for their own data | Can read the data directory; can run the app |
| Ocula Admin | Trusted application user | All operations |
| Ocula Standard | Limited application user | Read-only |
| Ocula Guest | Untrusted visitor at the login screen | Read-only, no account |
| Other local processes / other OS users | **Untrusted** | Must not reach the API or read data |
| Arbitrary websites in any browser | **Untrusted** | Must not reach the API (DNS rebinding, CSRF, CORS) |
| Remote network hosts | **Untrusted** | Targets and responders; their data is parsed defensively |
| Malicious capture content | **Untrusted** | Packet parsing must not execute or trust payloads |

```mermaid
flowchart LR
    U["User"] --> WV["Webview (views://mainview)"]
    WV -->|"loopback HTTP/WS<br/>X-Ocula-Key + Bearer"| BE["FastAPI 127.0.0.1"]
    X["Other local process"] -.->|"no key → rejected"| BE
    W["Arbitrary website"] -.->|"CORS/Origin + no key → rejected"| BE
    BE --> DB[("SQLite")]
    BE --> FS[("captures / reports")]
    BE -->|"validated argv, no shell"| OS["OS tools"]
    NET["Remote hosts"] -->|"untrusted responses"| BE
```

---

## 4. Threat model

### 4.1 STRIDE summary

| Threat | Scenario | Control | Residual |
| --- | --- | --- | --- |
| **Spoofing** | A malicious local page calls the API | Per-run 256-bit client key required; Origin allowlist; no cookies | A same-user process that reads main-process memory could recover the key (accepted; same-user trust) |
| **Tampering** | Modify settings or records without authorization | Backend RBAC, audit, `BEGIN IMMEDIATE` transactions, input validation | Admin is trusted by definition |
| **Repudiation** | Deny running a scan | Append-only audit log with actor snapshot and request ID | Audit can be deleted by an OS-level attacker (accepted) |
| **Information disclosure** | Read captures, hashes, tokens | Loopback-only, key + session, path confinement, redaction, payload permission split | Local user can read files on disk (OS-level protection only) |
| **Denial of service** | Flood the API or start 100 scans | Rate limits, semaphores, timeouts, body-size limits, queue bounds | A local same-user attacker can still kill the process |
| **Elevation of privilege** | Standard escalates to Admin | Live role resolution, server-side permission checks, no role field accepted from clients, last-admin protection | — |
| **CSRF** | A website triggers a state change | No cookies, custom header requirement, Origin validation, key required | — |
| **DNS rebinding** | `evil.com` resolves to `127.0.0.1` and calls the API | Host/Origin validation plus the client key (unreadable by the page) | — |
| **Command injection** | A crafted hostname/interface reaches a subprocess | argv arrays, no shell, strict validation, allowlisted flags | — |
| **Path traversal** | `../../` in a report/capture download | Server-generated names, resolved-path containment check | — |
| **Malicious packet data** | Crafted packets crash the parser or inject into UI | Defensive parsing, bounded lengths, output escaping, no HTML rendering of raw data | — |
| **Supply chain** | Compromised dependency | Lockfiles, hash-pinned installs, `pip-audit`/`npm audit` in CI, minimal dependency set | Upstream compromise remains possible |
| **Privilege abuse** | App used to scan third-party networks | Private-target default, public-target opt-in with confirmation, audit, no exploitation features | Admin can still scan authorized targets by design |

### 4.2 Out-of-scope threats

- A user with OS-level root/Administrator on the same machine. Such an attacker can read the database, attach to the process, or replace binaries. Ocula documents this and does not claim protection against it.
- Physical access to an unlocked machine.
- Compromise of the OS networking stack or the system webview engine.
- Covert exfiltration: Ocula makes **no** outbound connections except the network probes the user explicitly requests.

---

## 5. Local API protection

The API is the highest-value surface because it can initiate scans and captures.

### 5.1 Binding

- Uvicorn binds `127.0.0.1` only. `0.0.0.0`, `::`, and hostnames are rejected at startup.
- Proxy headers are disabled; `X-Forwarded-For` is ignored.
- The port is ephemeral, chosen by the supervisor, and not advertised.

### 5.2 Per-run client key

- 32 random bytes (`secrets.token_urlsafe(32)`), generated fresh on every launch.
- Passed to the backend via the `OCULA_CLIENT_KEY` environment variable and to the webview via the preload bootstrap.
- Required as `X-Ocula-Key` on every REST request and as the `key` query parameter on the WebSocket upgrade.
- Compared with `hmac.compare_digest`; failures return `401` **before routing**, with no detail about which check failed.
- Never written to disk, the database, logs, telemetry, or crash reports.
- Rotated on every restart, so a leaked key from a previous run is useless.

### 5.3 Origin and Host validation

- State-changing requests (`POST`, `PATCH`, `PUT`, `DELETE`) require an `Origin` in the allowlist: `views://mainview`, `http://localhost:5173`, `http://127.0.0.1:5173`.
- The `Host` header must be `127.0.0.1:<port>` or `localhost:<port>`.
- CORS allows only the listed origins, only the required headers, and no credentials.
- Requests with `Origin: null` are accepted only if they also carry a valid client key **and** a valid bearer token; the combination is not obtainable by a browser page.

### 5.4 CSRF

Ocula uses no cookies. Session tokens are sent explicitly in the `Authorization` header, which a cross-site form or image cannot set. CSRF is therefore structurally prevented; Origin validation is retained as defense in depth.

### 5.5 DNS rebinding

A rebinding attack needs the victim browser to send requests to `127.0.0.1`. It cannot read the `X-Ocula-Key` value from Ocula's webview, and CORS blocks reading responses. Combined with the key requirement, rebinding cannot reach a state-changing route.

### 5.6 Request limits

| Limit | Value |
| --- | --- |
| JSON body | 1 MB (except capture/report uploads, which do not exist in v1) |
| WebSocket client frame | 64 KB |
| Header size | Server default, enforced by Uvicorn |
| Concurrent requests per session | 120/min, burst 30 |
| Auth endpoints | 10/min per source IP |

---

## 6. Authentication

### 6.1 Password storage

- Argon2id via `argon2-cffi`: `time_cost=3`, `memory_cost=65536` KiB, `parallelism=4`, 16-byte salt, 32-byte hash.
- Parameters are stored in the encoded hash; on successful login, a hash with outdated parameters is transparently rehashed.
- Verification uses the library's constant-time comparison.
- Password policy: minimum 12 characters, maximum 128, rejected if it equals the username or a small common-password list; no forced composition rules (length beats composition).
- Passwords are never logged, never returned, and never included in audit detail.

### 6.2 Sessions

| Property | Value |
| --- | --- |
| Token | 32 random bytes, `secrets.token_urlsafe(32)`, prefixed `ocula_` |
| Storage | Only `SHA-256(token)` in `auth_sessions.token_hash` |
| Transport | `Authorization: Bearer` (REST); first message (WebSocket) |
| Absolute lifetime | 8 h (user), 2 h (guest) |
| Idle timeout | 30 min (user), 30 min (guest) |
| Client storage | Memory + `sessionStorage`; never `localStorage`, never a URL |
| Revocation | Logout, password change, deactivation, admin revoke, role change |
| Validation | Hash lookup, expiry, revocation, user active check, live role resolution |

`last_seen_at` is updated at most once per 60 s per session to avoid write amplification.

### 6.3 Login throttling

- Per username: 5 failures in 5 min → 15-minute lockout.
- Per IP: 10 failures in 10 min → 30-minute lockout.
- Lockout is recorded in `users.locked_until` and `login_attempts`; responses use a generic `invalid_credentials` to avoid username enumeration.
- `429` is returned only when the caller is already locked out, with `retry_after_s`.
- Every attempt is audited, including unknown usernames (stored as the attempted string).

### 6.4 First-run setup

- `POST /auth/setup` succeeds only when `users` is empty **and** `setup_complete` is unset.
- The check and insert run in a single `BEGIN IMMEDIATE` transaction; a concurrent second call gets `409`.
- No default account, no default password, no seeded credentials anywhere in the codebase or installers.
- If the database is deleted, setup runs again — this is intended and documented.

### 6.5 Guest mode

- Creates an ephemeral session (`role='guest'`, `user_id=NULL`), 2-hour expiry, rate-limited creation.
- Guests receive the Standard read-only permission set and cannot mutate anything.
- Guest sessions are audited; cleanup removes expired rows after 7 days.

---

## 7. Authorization

- Single `require_permission(Permission.X)` dependency on every protected route.
- Effective role is resolved from the live user row, not the session snapshot, so demotion is immediate.
- Denials produce `403 forbidden` with a stable code and an audit row (`outcome='denied'`).
- No client-supplied `role`, `user_id`, `is_admin`, or permission field is ever trusted; Pydantic schemas use `extra="forbid"` where privilege escalation could be attempted.
- Last-admin protection prevents demoting, deactivating, or deleting the only active Admin.
- WebSocket topics are authorized at subscribe time **and** re-checked on each dispatch.

Full matrix: [`RBAC.md`](RBAC.md).

---

## 8. Network operation safety

Ocula is a diagnostic tool, not an attack tool.

### 8.1 Target validation

| Rule | Enforcement |
| --- | --- |
| Targets must be a valid IPv4/IPv6 address, CIDR, or resolvable hostname | Pydantic + `ipaddress` + DNS resolution with a 2 s timeout |
| Loopback, link-local, multicast, broadcast, and unspecified addresses | Rejected for scans; loopback allowed only for explicit tests |
| Public targets | Denied unless `network.allow_public_targets=true` **and** the request sets `confirm_public=true`; audited |
| CIDR size | IPv4 `/16` max (65,536 hosts), IPv6 `/112` max |
| Port count | 4,096 per scan |
| Hostname resolution | Must resolve; the resolved address is re-validated against the same rules (prevents DNS-based redirection to a blocked range) |

### 8.2 No exploitation

- The port scanner performs **connect scans** and benign banner reads only (≤512 bytes, 2 s, no payloads beyond protocol-appropriate probes).
- No credential attempts, no authentication, no fuzzing, no exploit payloads, no write operations against targets.
- UDP probes send an empty or user-specified hex payload capped at 64 bytes, with no amplification potential.
- Security findings are **observations and recommendations**, never exploitation steps.

### 8.3 Rate and concurrency limits

Discovery 1, port scans 2, captures 1, diagnostics 4, reports 1, monitoring 8. Limits are enforced by the task manager semaphores and surfaced as `429`.

### 8.4 Capture restrictions

- Capture is restricted to detected local interfaces; loopback requires an explicit test flag.
- BPF filters are validated against a conservative grammar before being passed to TShark/dumpcap.
- Hard caps on duration, packet count, and file size; the service stops the capture when a cap is reached.
- Capture files are written only under `userData/captures` with server-generated names.
- Raw payloads and file downloads require `capture.payload` (Admin).

---

## 9. Subprocess and filesystem safety

### 9.1 Subprocess rules

1. Never use `shell=True`, `os.system`, or string command construction.
2. Every command is an argv list built from a fixed template with validated values.
3. Interface names must match `^[A-Za-z0-9_.:@-]{1,64}$`; hostnames must pass IDNA/label validation; ports are integers in range.
4. Timeouts are mandatory (default 5 s, max 60 s per invocation); on timeout the process is terminated.
5. Output is capped (for example 1 MB) to prevent memory exhaustion from a hostile tool.
6. The child environment is minimal: no inherited secrets; `OCULA_CLIENT_KEY` is **not** passed to network tools.
7. Working directory is the data directory, never a user-supplied path.
8. Exit codes and stderr are captured, sanitized, and logged without secrets.

### 9.2 Filesystem rules

1. All generated paths come from server-side builders under `userData/{captures,reports,backups}`.
2. User-supplied filenames are never used for writes. Downloads map an ID to a stored path.
3. Before reading or deleting, the resolved path must satisfy `path.resolve().is_relative_to(base.resolve())`.
4. Symlinks are rejected for capture/report files (`Path.is_symlink()` check).
5. Upload endpoints do not exist in v1; there is no user-controlled file write surface.
6. Report/capture deletion confirms the file is inside the allowed base before unlinking.

---

## 10. Input validation and output safety

- Every request body is a Pydantic model with explicit types, bounds, and `extra="forbid"`.
- Enumerations are validated against `Literal`/`Enum`, mirrored by SQLite `CHECK` constraints.
- Free-text fields have length caps and are stored as plain text; the UI renders them as text, never as HTML.
- React escapes by default; `dangerouslySetInnerHTML` is prohibited by lint rule.
- Banner and packet "info" strings are sanitized (control characters removed) and truncated before display.
- Error responses contain a stable code, a safe message, and a request ID — never a stack trace, SQL, or absolute path.
- SQL is always parameterized through SQLAlchemy; raw string SQL is prohibited except for reviewed maintenance statements.

---

## 11. Secrets, logging, and redaction

- **Never logged:** passwords, password hashes, session tokens, client keys, full capture payloads, Authorization headers.
- The logging processor redacts keys matching `password|token|secret|key|authorization|cookie`.
- Request logging records method, path (without query values that could contain tokens), status, duration, and request ID.
- The WebSocket `key` query parameter is stripped before any log line is written.
- Crash reports, if added later, must be local-only and redacted.
- `.env` files are not used in production; configuration comes from the supervisor environment.

---

## 12. Data at rest

| Control | Implementation |
| --- | --- |
| Directory permissions | The backend ensures `userData`, `captures`, `reports`, `backups`, and `logs` are created with mode `0700` (Linux). Windows inherits the per-user `%APPDATA%` ACL. |
| Database | SQLite file inside `userData`; no encryption in v1 (SQLCipher is a possible later enhancement). |
| Capture files | Inside `userData/captures`, mode `0600`. |
| Backups | Inside `userData/backups`, mode `0600`. |
| Retention | 90-day default deletion of operational data, including capture files. |
| Uninstall | User data is **not** removed automatically; the uninstall documentation explains where it lives. |

Encryption at rest is explicitly **not** claimed in v1. The threat model assumes OS-level protection of the user profile. This is documented in the README and the technical report.

---

## 13. Audit logging

Append-only `audit_logs` records:

| Category | Actions |
| --- | --- |
| Authentication | `auth.setup`, `auth.login`, `auth.login_failed`, `auth.logout`, `auth.guest`, `auth.password_change` |
| Users | `user.create`, `user.update`, `user.deactivate`, `user.delete`, `user.password_reset`, `session.revoke` |
| Operations | `discovery.start`, `monitoring.start`, `diagnostic.run`, `scan.start`, `capture.start`, `capture.stop`, `security.assess`, `report.generate` |
| Data | `record.delete`, `report.download`, `export.csv`, `settings.update`, `retention.run`, `backup.create` |
| Security | `auth.denied`, `permission.denied` |

Each row stores actor id, username snapshot, role, action, resource type/id, outcome, IP, request ID, and redacted detail. Audit rows are never updated or deleted through the API; retention removes rows older than 365 days.

---

## 14. Supply chain and build integrity

- Backend dependencies are pinned in `uv.lock` with hashes; CI installs with `uv sync --frozen`.
- Frontend dependencies are pinned in `bun.lock`/`package-lock.json`; CI installs frozen.
- `pip-audit` and `npm audit --omit=dev` run in CI; high/critical findings fail the build unless explicitly triaged with a documented reason.
- Only well-maintained packages are used; the dependency list is intentionally small (see `PLATFORM.md`).
- Electrobun and Hutch are pinned to exact versions; the devkit is generated from the pinned release.
- Build artifacts include `build-info.json` (git SHA, dependency versions, build time) and SHA-256 checksums.
- Code signing: Windows Authenticode and Linux package signing are documented as release steps; unsigned local builds are acceptable for development and the course demo, and this limitation is stated in the README.
- No postinstall scripts from untrusted packages; the Electrobun package is dependency-free by design.

---

## 15. Residual risks

| # | Risk | Likelihood | Impact | Mitigation / position |
| --- | --- | --- | --- | --- |
| R1 | A same-user local process reads the client key from process memory and drives the API | Low | High | Accepted: same-user processes can already read the database and kill the app. Key rotation per run limits persistence. |
| R2 | The webview engine (WebKitGTK/WebView2) has a vulnerability | Low | High | Use the OS-provided evergreen engine; keep the app updated; no remote content is loaded. |
| R3 | Capture files contain sensitive third-party traffic | Medium | High | Admin-only payload access, retention, directory permissions, explicit user consent copy in the UI. |
| R4 | PyInstaller binaries trigger antivirus false positives | Medium | Medium | One-folder build, no UPX, signing guidance, documented exclusion steps. |
| R5 | A malicious DNS response redirects a scan to a blocked range | Low | Medium | Resolve first, re-validate the resolved address against target rules. |
| R6 | SQLite corruption on power loss | Low | Medium | WAL, `synchronous=NORMAL`, pre-migration backups, `quick_check` after unclean shutdown. |
| R7 | Admin scans a network they do not own | Medium | Medium | Private-by-default, public opt-in with confirmation, audit trail, prominent legal notice in the scan UI. |
| R8 | Logs leak target names or paths | Medium | Low | Redaction, local-only logs, no telemetry. |
| R9 | A dependency is compromised upstream | Low | High | Lockfiles with hashes, audit in CI, minimal dependency set, pinned Electrobun/Hutch. |
| R10 | Unsigned installers are blocked by SmartScreen/Gatekeeper-like prompts | Medium | Low | Documented; signing is a release step when certificates are available. |

---

## 16. Security test checklist

- [ ] Requests without `X-Ocula-Key` are rejected before routing.
- [ ] Requests with a wrong key are rejected with no information leak.
- [ ] Requests from a disallowed `Origin` are rejected for state-changing methods.
- [ ] A Standard token gets `403` on every mutating endpoint (table-driven test over the route list).
- [ ] A Guest token gets `403` on every mutating endpoint.
- [ ] A Standard token cannot read another user's task.
- [ ] A client-supplied `role`/`user_id` field cannot change privileges.
- [ ] The last Admin cannot be demoted, deactivated, or deleted.
- [ ] A second `/auth/setup` returns `409`.
- [ ] Password hashes use Argon2id with the configured parameters.
- [ ] Login throttling locks after 5 failures and returns `429` with `retry_after_s`.
- [ ] Session expiry and revocation are enforced on REST and WebSocket.
- [ ] WebSocket upgrade without the key fails; auth timeout closes with `4408`.
- [ ] A revoked session is disconnected with `4401`.
- [ ] `capture.payload` is denied to Standard/Guest.
- [ ] Path traversal attempts on report/capture downloads are rejected.
- [ ] Command injection attempts in hostname/interface fields are rejected by validation.
- [ ] BPF filter injection attempts are rejected.
- [ ] Public scan targets are denied by default.
- [ ] Logs contain no token, key, or password (automated grep test over captured log output).
- [ ] Error responses contain no stack traces or absolute paths.
- [ ] Data directories are created with `0700`/`0600` on Linux.
