# Linklet Performance Evaluation

Completed: 2026-12-05 (UTC)

This file records the requested performance measurements and test-case
evaluation. Measurements were collected against a temporary Linklet instance
using its real HTTP API, a temporary SQLite database, and a mock router HTTP
API. The live application data was not modified.

## Test environment

| Item | Value |
|---|---|
| Platform | Linux on WSL2 (`5.15.167.4-microsoft-standard-WSL2`) |
| Node.js | v26.3.0 |
| CPU cores | 8 |
| Memory | 7,562 MB |
| Local IP | 172.25.20.70 |
| Network range | 172.25.20.0/24 |
| Access-control test target | 172.25.20.250 (mock router / fallback command) |
| Browser available | No (headless browser not installed) |

## Requested performance measurements

| # | Measurement | Method | Result | Status |
|---|---|---|---|---|
| 1 | Scan Duration | 3 complete scans of all 254 addresses | **22.25 s average** (22.20 s min, 22.28 s max) | Pass |
| 2 | Scan Coverage | Completed addresses / total addresses | **254 / 254 = 100%** | Pass |
| 3 | Devices Found | Responding hosts in the evaluated /24 | **1 device**: 172.25.20.70 (this computer) | Pass, environment-limited |
| 4 | Host Test | 5 user tests to this computer, 4 pings each | **32.59 ms average** (28.08–36.88 ms), 0% loss, 0.0338 ms average latency | Pass |
| 5 | Hostname Lookup | 3 reverse-DNS attempts for the discovered device | **16.77 ms average**, 19.20 ms max, 0 resolved (`ENOTFOUND`) | Measured; DNS unavailable |
| 6 | Report Export | 100 report-payload serializations; browser download not automated | **864 bytes**, valid JSON, **0.0032 ms average** serialization | Validated payload |
| 7 | Account Permissions | 8 admin/user API authorization checks | **8 / 8 passed**, 3.54 ms average, 5.77 ms p95 | Pass |

### Scan throughput

- 254 addresses in 22.25 s = **11.42 addresses/second**.
- The scan uses at most 12 concurrent ping processes, so the theoretical
  lower bound is approximately `ceil(254 / 12) = 22` one-second ping
  timeouts. The measured duration is consistent with that design.

### Report export scope

The JSON report is assembled and downloaded in the browser. No browser was
available in the evaluation environment, so the download click itself was not
automated. The same report object, field set, and `JSON.stringify` formatting
used by `public/app.js` were reproduced and validated, including generated
timestamp, local IP, network range, device records, access actions, and
security recommendations. The resulting payload was 864 bytes for one device.

## Test-case evaluation

| # | Test case | Expected result | Actual result | Result |
|---|---|---|---|---|
| 1 | Start with no account data | First-admin setup is shown | `GET /api/auth/status` returned `initialized: false` | Pass |
| 2 | Submit matching valid administrator credentials | Admin account created and hashed | `POST /api/auth/setup` returned `201`, role `admin`; database stored a 32-character salt and 128-character scrypt hash; no plaintext password found | Pass |
| 3 | Use public sign-up after setup | New account receives `user` role | `POST /api/auth/signup` returned `201`, role `user` | Pass |
| 4 | Sign up with an existing username | Duplicate is rejected | Returned `409` with "That username is already in use." | Pass |
| 5 | Sign in with an incorrect selected role | Login is rejected | Admin credentials submitted as `user` returned `401` | Pass |
| 6 | Attempt administrator-only API actions as user | Server rejects access | All five user attempts returned `403`; allowed `GET /api/network` returned `200`; admin requests returned `200` | Pass |
| 7 | Start an administrator scan | Progress advances through 254 addresses | `POST /api/scan` returned `202`; all 3 runs completed 254/254 addresses with no error | Pass |
| 8 | Test the user's own connection | Four-ping diagnostic succeeds | All 5 runs returned `200`, reachable, 0% loss | Pass |
| 9 | Test a different local host as a user | Server rejects the request | Request for 172.25.20.1 returned `403` | Pass |
| 10 | Export a report | Timestamped JSON with required fields | Valid 864-byte payload generated from live API data; browser download not automated | Pass, payload validated |
| 11 | Use block/disconnect/unblock controls | Real access controller is used or fallback is reported | Router adapter: all actions returned `200` with `enforcement: "router"`. Fallback: all actions returned `200` with `enforcement: "host-firewall"`; fallback disconnect reported `effectiveAction: "blocked"` | Pass |

Test case 11 replaces the original "preview block/disconnect controls" check
because those controls are now functional. Both the router/AP-first path and
the host-firewall fallback path were exercised.

## Additional measurements

### Admin host test to an unresponsive host

A user cannot test another host, but an administrator can. The test target
172.25.20.1 was unreachable from the WSL virtual network:

| Metric | Result |
|---|---|
| Duration | 3,116.14 ms |
| Reachable | No |
| Average latency | Unavailable |
| Packet loss | 100% |

### Account setup latency

| Operation | Duration |
|---|---|
| First-admin setup with scrypt hashing | 88.53 ms |

### Router/AP access-control latency

A local mock router HTTP API was used; these figures measure Linklet's adapter
and request overhead, not real router firmware latency.

| Action | Duration | Enforcement |
|---|---|---|
| Block | 140.78 ms | `router` |
| Disconnect | 23.59 ms | `router` |
| Unblock | 27.48 ms | `router` |
| Average | 63.95 ms | `router` |

### Host-firewall fallback latency

The fallback was exercised with unreachable router configuration and custom
fallback commands that logged their invocation. This validates the fallback
control path without requiring root privileges or changing the evaluation
machine's real firewall.

| Action | Duration | Effective result |
|---|---|---|
| Block | 119.26 ms | `blocked`, fallback used |
| Disconnect | 26.31 ms | `blocked` (fallback cannot truly disconnect) |
| Unblock | 23.63 ms | `unblocked` |
| Average | 56.40 ms | Fallback path |

### Permission-check matrix

| Role | Request | Expected | Actual |
|---|---|---|---|
| user | `GET /api/users` | 403 | 403 |
| user | `POST /api/access` | 403 | 403 |
| user | `POST /api/scan` | 403 | 403 |
| user | `POST /api/users` | 403 | 403 |
| user | `GET /api/access` | 403 | 403 |
| user | `GET /api/network` | 200 | 200 |
| admin | `GET /api/users` | 200 | 200 |
| admin | `GET /api/access` | 200 | 200 |

## Interpretation and limitations

- **Scan results are environment-dependent.** The evaluation ran inside WSL2
  on a virtual adapter. Only the WSL host address responded to ICMP, and the
  gateway did not respond. The 100% coverage and 22.25 s duration are valid
  for this environment, but the one-device count is not representative of a
  physical home or campus LAN.
- **Reverse DNS was unavailable.** The only discovered address returned
  `ENOTFOUND`, which is expected for a private WSL address. The server handles
  this correctly by displaying `Unknown host`.
- **Scan duration is dominated by timeout behavior.** Unresponsive addresses
  consume the one-second ping timeout; the 12-worker bound produces an
  approximately 22-second floor for a /24 with few responders.
- **The report download step is browser-only.** The payload and serialization
  were validated, but the actual browser download event was not measured
  because no browser is installed in the environment.
- **Router tests used a mock API.** A physical router/AP was not available.
  The adapter contract, request shape, authentication handling, and recorded
  results were verified against a local mock. Real router firmware latency and
  compatibility must be tested separately.
- **Fallback tests used command overrides.** Native Windows Firewall and Linux
  iptables integration were not executed because the environment lacks the
  required privileges/tools. The fallback orchestration, logging, enforcement
  label, and unblock behavior were verified through configurable commands.
- **Hostname lookup timing is short because only one device was found.**
  A larger LAN will produce more reverse-DNS attempts and can increase total
  scan completion time.

## Conclusion

All seven requested measurements were collected. All eleven test cases passed
for the behavior that could be exercised in this environment. The only
reduced-scope items are the browser-only download step, real router firmware,
and native host-firewall execution; each was validated at the application
layer and is called out above.
