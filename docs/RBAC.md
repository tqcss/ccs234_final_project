# Ocula — Roles, Permissions, and RBAC

> **Status:** Batch 0 — authorization contract.
> **Principle:** the backend is the only authority. The UI may hide controls, but every route and WebSocket topic is independently authorized.
> **Last updated:** 2026-11-29

---

## 1. Roles

| Role | How it is created | Persistence | Summary |
| --- | --- | --- | --- |
| **Admin** | First-run setup; additional Admins created by an existing Admin | `users` row (`role='admin'`) | Full access to every page and operation, including user management, settings, scans, captures, reports, deletions, and audit logs. |
| **Standard** | Admin creates the account | `users` row (`role='standard'`) | Read-only access to operational data and history. Cannot run operations, modify data, export, or manage users/settings. |
| **Guest** | "Continue as guest" on the login screen | Ephemeral `auth_sessions` row (`role='guest'`, `user_id=NULL`) | Same viewing permissions as Standard. No account, no persistence beyond the session, no modifications. |

There are exactly two registered account roles. Guest is an unauthenticated access mode represented by a short-lived session, not a database user.

### 1.1 Role resolution

- For **user sessions**, the role is read from the `users` row on every request, not from the session snapshot. Demoting or deactivating a user takes effect immediately, even for an existing session.
- For **guest sessions**, the role is the session snapshot (`guest`), because there is no user row.
- The `auth_sessions.role` column is retained for audit correlation and guest sessions.
- An inactive user's sessions are rejected with `401` and revoked by the user-management service.

---

## 2. Permission catalog

Permissions are strings in the form `<domain>.<action>`. Routes declare exactly one required permission; some destructive routes also require a confirmation flag and an ownership check.

| Permission | Meaning |
| --- | --- |
| `app.view` | View the authenticated application shell and dashboard. |
| `system.view` | View host information, interfaces, capabilities, storage, and dependency status. |
| `devices.view` | View device inventory, details, duplicates, and discovery history. |
| `devices.manage` | Edit device labels/notes/type, archive devices, hard-delete eligible devices. |
| `discovery.view` | View discovery sessions and results. |
| `discovery.run` | Start or cancel a discovery session. |
| `monitoring.view` | View monitoring sessions, metrics, and live snapshots. |
| `monitoring.control` | Start, pause, resume, or stop monitoring sessions. |
| `diagnostics.view` | View diagnostic tools, results, and history. |
| `diagnostics.run` | Execute diagnostics and cancel owned diagnostic tasks. |
| `portscan.view` | View the port scanner, common ports, scan history, and results. |
| `portscan.run` | Start or cancel a port scan. |
| `capture.view` | View capture capabilities, capture history, metadata, and protocol stats. |
| `capture.run` | Start, stop, or delete a packet capture. |
| `capture.payload` | View historical packet payloads and download raw capture files. |
| `security.view` | View security findings, summaries, and history. |
| `security.run` | Run a security assessment. |
| `security.manage` | Acknowledge or resolve security findings. |
| `topology.view` | View the topology graph. |
| `topology.export` | Export the topology graph. |
| `alerts.view` | View alerts and alert rules. |
| `alerts.manage` | Acknowledge/resolve alerts and edit alert rules. |
| `reports.view` | View existing reports and download them. |
| `reports.generate` | Generate, regenerate, pin, or unpin reports. |
| `reports.delete` | Delete reports. |
| `history.view` | View unified history across modules. |
| `history.delete` | Delete eligible historical records. |
| `settings.view` | View settings and the safe dependency/storage subset. |
| `settings.manage` | Modify settings, probe dependencies, run retention, create backups. |
| `users.manage` | Create, edit, deactivate, delete users; reset passwords; revoke sessions. |
| `audit.view` | View and export audit logs. |
| `export.data` | Export devices, diagnostics, scans, alerts, history, topology, or configuration data. |
| `notifications.receive` | Receive desktop notifications for alerts. |

Permissions are additive within a role. There are no per-user overrides in v1; the role is the complete grant.

---

## 3. Permission matrix

Legend: **Yes** = allowed. **No** = denied by the backend (`403 forbidden`). **Safe subset** = a reduced read-only response that omits sensitive fields.

| Capability | Admin | Standard | Guest |
| --- | --- | --- | --- |
| Sign in / sign out / view own profile | Yes | Yes | Yes (guest session) |
| Change own password | Yes | Yes | No (no password) |
| View Overview dashboard | Yes | Yes | Yes |
| View network events / timeline | Yes | Yes | Yes |
| View host, interfaces, capabilities | Yes | Yes | Yes |
| View device inventory and details | Yes | Yes | Yes |
| Edit device labels/notes/type | Yes | No | No |
| Archive/delete devices | Yes | No | No |
| Run discovery | Yes | No | No |
| View discovery history | Yes | Yes | Yes |
| Export device CSV | Yes | No | No |
| View monitoring sessions/metrics | Yes | Yes | Yes |
| Start/pause/resume/stop monitoring | Yes | No | No |
| View diagnostics tools/results | Yes | Yes | Yes |
| Run ping/traceroute/DNS/TCP/UDP/MTU diagnostics | Yes | No | No |
| Use subnet calculators | Yes | Yes | Yes |
| View ARP/neighbor/routing tables | Yes | Yes | Yes |
| Run port scans | Yes | No | No |
| View port scan history/results | Yes | Yes | Yes |
| Export port scan CSV | Yes | No | No |
| View capture metadata/protocol stats | Yes | Yes | Yes |
| Start/stop/delete captures | Yes | No | No |
| View packet payloads / download pcap | Yes | No | No |
| View security findings | Yes | Yes | Yes |
| Run security assessment | Yes | No | No |
| Acknowledge/resolve findings | Yes | No | No |
| View topology | Yes | Yes | Yes |
| Export topology | Yes | No | No |
| View alerts and rules | Yes | Yes | Yes |
| Acknowledge/resolve alerts | Yes | No | No |
| Edit alert rules/thresholds | Yes | No | No |
| View existing reports | Yes | Yes | Yes |
| Download existing reports | Yes | Yes | Yes |
| Generate/regenerate/pin reports | Yes | No | No |
| Delete reports | Yes | No | No |
| View unified history | Yes | Yes | Yes |
| Delete historical records | Yes | No | No |
| View settings (safe subset) | Yes | Yes | Yes |
| Modify settings | Yes | No | No |
| Probe dependencies | Yes | No | No |
| Run retention / create backup | Yes | No | No |
| View dependency/storage status | Yes | Yes | Yes |
| Manage users | Yes | No | No |
| View audit logs | Yes | No | No |
| Export audit CSV | Yes | No | No |
| Receive desktop alert notifications | Yes | Yes | Yes |
| Receive packet payload events | Yes | No | No |
| Receive task events for own tasks | Yes | Yes (none) | Yes (none) |

### 3.1 Interpretation notes

- **Standard/Guest read scope.** The specification lists dashboard, devices, monitoring, diagnostics history, topology, alerts, security findings, and existing reports. This design additionally allows read-only visibility of discovery history, port-scan history/results, capture metadata, unified history, and the safe settings subset. These are all read-only views of data the application already collects; they do not grant any operation. If the course requires a narrower Standard scope, remove the corresponding `.view` permissions from the Standard/Guest grants without changing route code.
- **Raw packet data.** `capture.payload` is Admin-only because payloads can contain credentials, personal data, and third-party traffic. Metadata and protocol summaries remain visible to Standard/Guest.
- **Exports.** Any operation that writes a file for use outside the app is `export.data` (Admin). Downloading an already-generated report is `reports.view` because the report is an existing application artifact; it is audited.
- **Settings.** Standard/Guest receive a safe subset: default interface, notification status, retention summary, and dependency availability. They do not see user lists, paths, or security-sensitive configuration.
- **Audit.** Admin-only, as specified. Guest sessions are themselves audited.
- **Guest = Standard for viewing.** The matrix intentionally mirrors Standard for every `.view` permission. Any future divergence must be documented and tested.

---

## 4. Enforcement points

### 4.1 REST

Every route declares its permission through a dependency:

```python
@router.post("/port-scans", dependencies=[Depends(require_permission(Permission.PORTSCAN_RUN))])
def create_scan(...):
    ...
```

`require_permission` performs, in order:

1. Validate the `X-Ocula-Key` header (middleware, before routing).
2. Resolve `Authorization: Bearer` to a session row.
3. Reject if the session is missing, revoked, or expired.
4. Reject if the session is a user session whose user is inactive or deleted.
5. Resolve the effective role (live user role, or `guest`).
6. Check the permission grant.
7. On denial, append an audit row with `outcome='denied'` and raise `403 forbidden`.

There is no route that relies on "authenticated only" for a sensitive operation. Public routes are explicitly allowlisted: `/health`, `/version`, `/auth/status`, `/auth/setup`, `/auth/login`, `/auth/guest`, and CORS preflight.

### 4.2 Ownership

Some resources are scoped to the creating user even for Admins:

- `GET /tasks/{id}` and `POST /tasks/{id}/cancel`: owner or `users.manage`.
- `GET /auth/sessions`: `users.manage`; a user may list only their own sessions via `/auth/me` (no separate endpoint in v1).
- Reports and scans are visible to all read roles, but generation/deletion is Admin-only.

### 4.3 WebSocket

- The upgrade requires a valid client key.
- The first message must authenticate within 5 seconds.
- `subscribe` checks each topic against the role:
  - All authenticated roles may subscribe to `system`, `overview`, `devices`, `alerts`, `security`, `health`, `monitoring:{id}`, `discovery:{id}`, and `capture:{id}` metadata events.
  - `capture.packets` is filtered out for roles without `capture.payload`.
  - `task:{id}` requires ownership or `users.manage`.
  - `desktop` is service-only and rejects user sessions.
- Every event dispatch re-checks session expiry and topic authorization; a mid-stream revocation closes the connection with `4401`.
- WebSocket messages cannot mutate state. There is no "start scan" or "acknowledge alert" message; those are REST calls.

### 4.4 UI

- `PermissionGate` hides or disables controls based on the permission list returned by `/auth/me` and `/auth/login`.
- Hiding is a usability measure only. Tests call the API directly with Standard/Guest tokens to prove the backend rejects the operation.
- A denied action that somehow reaches the API returns `403` and shows a toast; it never crashes the page.

### 4.5 Session and role changes

| Event | Effect |
| --- | --- |
| User deactivated | All sessions rejected immediately; rows revoked. |
| User role changed | Effective role changes on the next request; the UI refreshes permissions on `401/403` or a settings event. |
| Password changed | All other sessions revoked; current session kept. |
| Admin resets a password | All target user sessions revoked; `must_change_password=true`. |
| Guest session expires | WebSocket closes `4401`; REST returns `401`; UI returns to login. |
| Last admin protection | Cannot demote, deactivate, or delete the last active Admin. |

---

## 5. Guest mode

1. `POST /auth/guest` creates a session with `role='guest'`, `user_id=NULL`, `is_guest=1`, 2-hour absolute expiry.
2. The response includes a token and the guest permission list (same `.view` set as Standard).
3. The UI shows a persistent "Guest — read-only" badge in the top bar.
4. Guest sessions cannot change passwords, manage users, modify settings, run operations, export data, or view audit logs.
5. Logout revokes the session immediately. Closing the app does not need to revoke it, but the cleanup job removes expired guest rows after 7 days.
6. Guest creation is rate-limited (10/min per source IP) to prevent session-table flooding.
7. Guest actions that are denied are audited with `username_snapshot='guest'` and `role='guest'`.

---

## 6. Permission-to-endpoint map

This is a compact index; the full endpoint table is in [`API.md`](API.md).

| Permission | Representative endpoints |
| --- | --- |
| `app.view` | `GET /overview`, `/overview/health`, `/overview/timeline` |
| `system.view` | `GET /system/info`, `/system/capabilities`, `/interfaces` |
| `devices.view` | `GET /devices`, `/devices/{id}`, `/devices/duplicates` |
| `devices.manage` | `PATCH /devices/{id}`, `DELETE /devices/{id}` |
| `discovery.view` | `GET /discovery/sessions*` |
| `discovery.run` | `POST /discovery/sessions`, `POST /discovery/sessions/{id}/cancel` |
| `monitoring.view` | `GET /monitoring/sessions*`, `/monitoring/live` |
| `monitoring.control` | `POST /monitoring/sessions*` (start/pause/resume/stop) |
| `diagnostics.view` | `GET /diagnostics/*` history/tables, `POST /diagnostics/subnet` |
| `diagnostics.run` | `POST /diagnostics/{ping,continuous-ping,traceroute,dns,reverse-dns,tcp,udp,mtu}` |
| `portscan.view` | `GET /port-scans*` |
| `portscan.run` | `POST /port-scans`, `POST /port-scans/{id}/cancel` |
| `capture.view` | `GET /captures*` metadata/stats |
| `capture.run` | `POST /captures`, `POST /captures/{id}/stop`, `DELETE /captures/{id}` |
| `capture.payload` | `GET /captures/{id}/packets`, `GET /captures/{id}/download` |
| `security.view` | `GET /security/findings*`, `/security/summary`, `/security/history` |
| `security.run` | `POST /security/assess` |
| `security.manage` | `POST /security/findings/{id}/{acknowledge,resolve}` |
| `topology.view` | `GET /topology` |
| `topology.export` | `GET /topology/export.{json,csv}` |
| `alerts.view` | `GET /alerts*`, `/alerts/rules` |
| `alerts.manage` | `POST /alerts/{id}/{acknowledge,resolve}`, `PATCH /alerts/rules/{key}` |
| `reports.view` | `GET /reports*`, `GET /reports/{id}/download` |
| `reports.generate` | `POST /reports`, `PATCH /reports/{id}`, `POST /reports/{id}/regenerate` |
| `reports.delete` | `DELETE /reports/{id}` |
| `history.view` | `GET /history` |
| `history.delete` | `DELETE /history/{type}/{id}` |
| `settings.view` | `GET /settings`, `/settings/dependencies`, `/settings/storage` |
| `settings.manage` | `PATCH /settings`, `/settings/reset`, `/settings/dependencies/probe`, `/settings/retention/run`, `/settings/backup`, `/settings/export` |
| `users.manage` | `GET/POST/PATCH/DELETE /users*`, `/auth/sessions*` |
| `audit.view` | `GET /audit`, `/audit/export.csv` |
| `export.data` | All `*.csv` exports except report downloads and audit (which also require `audit.view`) |
| `notifications.receive` | Desktop notification subscription; always granted to all roles |

---

## 7. Test matrix

Every permission is tested at three levels.

### 7.1 Backend API tests

For each mutating endpoint:

| Actor | Expected |
| --- | --- |
| Admin | `200/201/202` (or documented `4xx` for invalid input) |
| Standard | `403 forbidden` |
| Guest | `403 forbidden` |
| No token | `401 unauthenticated` |
| Invalid token | `401 unauthenticated` |
| Expired token | `401 unauthenticated` |
| Missing `X-Ocula-Key` | `401/403` before routing |
| Deactivated user token | `401` |

For each read endpoint:

| Actor | Expected |
| --- | --- |
| Admin | `200` |
| Standard | `200` |
| Guest | `200` (safe subset where documented) |

### 7.2 WebSocket tests

| Test | Expected |
| --- | --- |
| No client key | HTTP upgrade rejected |
| No auth message within 5 s | Close `4408` |
| Invalid token | Close `4401` |
| Standard subscribes to `alerts` | `subscribed` |
| Standard subscribes to `capture:{id}` | Metadata allowed; `capture.packets` filtered |
| Standard subscribes to another user's `task:{id}` | Rejected |
| Guest subscribes to `audit` (not a topic) | Rejected as unknown |
| Session revoked mid-stream | Close `4401` |
| Malformed frame | Close `4400` or `error` |

### 7.3 Frontend visibility tests

| Test | Expected |
| --- | --- |
| Admin sees "Run scan" | Button rendered and enabled |
| Standard sees "Run scan" | Button hidden or disabled with a tooltip |
| Guest sees "Run scan" | Hidden |
| Standard navigates to `/settings/users` | Redirect/forbidden page |
| Guest sees the guest badge | Badge rendered |
| Direct API call from a Standard token | `403`, not a UI-only block |

### 7.4 Security regression tests

- A Standard token cannot escalate by changing the `role` field in a request body (the field is ignored/rejected).
- A Standard token cannot access another user's task or session.
- A guest cannot create a user via `/auth/setup` after initialization.
- A second `/auth/setup` call returns `409`.
- The last Admin cannot be demoted/deleted.
- A revoked session cannot reconnect to the WebSocket.

---

## 8. Audit requirements by role

| Action | Actor roles | Audit outcome |
| --- | --- | --- |
| Login success/failure | All | `success` / `failure` |
| Logout | All | `success` |
| Guest session created | Guest | `success` |
| Permission denied | All | `denied` |
| Discovery/scan/capture/report start | Admin | `success` |
| Settings change | Admin | `success` |
| User create/update/delete/reset | Admin | `success` |
| Record deletion | Admin | `success` |
| Export/download | Admin (reports also Standard/Guest) | `success` |
| Retention run | System/Admin | `success` |

Audit detail includes the request ID, resource type/id, and redacted before/after values. It never includes passwords, tokens, client keys, or raw packet payloads.
