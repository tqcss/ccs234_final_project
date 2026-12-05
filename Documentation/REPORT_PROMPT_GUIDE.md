# Linklet Documentation Guide and Writing Prompt

Use this guide to prepare the final technical report and to prompt a writing
assistant to draft it. It combines the CCS 234 ALA requirements with facts
verified in the current Linklet source. Replace every bracketed placeholder
with your own information, screenshots, and measured results. Do not present
sample values as final test results.

## 1. Assignment requirements

The primary reference is [ALA CCS 234.pdf](<../ALA CCS 234.pdf>). Its
documentation outline and submission instructions require:

- **Chapter 1 - Introduction:** background, problem statement, and objectives.
- **Chapter 2 - System Design:** network architecture, flowchart, and use-case
  diagram.
- **Chapter 3 - Implementation:** tools used and source-code description.
- **Chapter 4 - Results and Testing:** screenshots and performance evaluation.
- **Chapter 5 - Conclusions and Recommendations.**
- **References.**
- Follow the required page template. Format the report in Times New Roman,
  12-point type, fully justified, double-spaced, using the specified bold,
  italic, and underline styling.
- Prepare **10-15 presentation slides** covering the title, overview, problem,
  objectives, methodology, architecture, features, demonstration, results, and
  conclusion.
- Record a **5-10 minute demonstration video**, in formal attire, showing
  application startup, features, testing results, and final output.
- Submit a compressed folder named
  `LASTNAME_FIRSTNAME_FINALPROJECT.zip`, containing `SourceCode`,
  `Presentation`, `VideoDemo`, and `README.txt`. Submit `Documentation`
  separately through Teams; do not include it in that ZIP.

The handout says to use an attached page template. The provided ALA PDF has
two pages and does not itself contain that template, so obtain the template
separately if your instructor supplied one.

The workspace also contains
[Final Project in CCS234 (2026).pdf](<../Final Project in CCS234 (2026).pdf>).
It supplements the ALA with an **8-12 page** final-report length, a **1-2 page
proposal**, a **2-3 page progress report**, and detailed feature requirements.
Confirm with your instructor if the two documents differ; follow the ALA
formatting and submission instructions.

The companion brief describes these earlier deliverables:

- **Project proposal (1-2 pages):** title, problem statement, objectives,
  methodology, tools/technologies, and expected output.
- **Progress report (2-3 pages):** system design, screenshots, a sample code
  excerpt, accomplishments, and remaining tasks.

Its core-feature checklist maps to the current implementation as follows:

| Brief requirement | Current Linklet coverage |
|---|---|
| Detect local IP, display range, list active devices | Implemented for the selected local `/24`; ICMP-filtered devices may not respond. |
| Ping selected devices; show response time and packet loss | Four-ping diagnostic reports reachability, average parsed latency, and loss. |
| Show hostname, IP, average latency, maximum latency, and packet loss | Hostname, IP, average latency, and loss are shown; maximum latency is not currently calculated. |
| Report date/time, devices, ping results, and performance summary | JSON export includes timestamp, device data, and recommendations; it does not contain every ping attempt or an aggregate performance summary. |
| Provide security recommendations | Static recommendations and a weak-connectivity note are provided; they are basic guidance, not a security audit. |

### Grading criteria

Use this checklist to ensure the report and demonstration provide evidence for
each criterion:

| Criterion | Points | Evidence to prepare |
|---|---:|---|
| Functionality | 30 | Demonstrate required features and include test results. |
| Technical implementation | 20 | Explain networking concepts, protocols, and tools accurately. |
| User interface and design | 10 | Include screenshots and discuss usability. |
| Documentation quality | 15 | Provide the required chapters, diagrams, citations, and clear writing. |
| Testing and evaluation | 10 | Show repeatable test cases and measured performance. |
| Presentation and demonstration | 10 | Prepare slides, a working demonstration, and clear narration. |
| Innovation and creativity | 5 | Describe Linklet's visual map, role-based access, or other verified additions. |

## 2. Verified project facts

Use these facts as the source of truth. If the code changes, update this guide
and re-check claims before writing the report.

### Project identity and purpose

- **Course:** CCS 234 - Communications and Networking.
- **Project title:** Network Monitoring and Performance Analysis System.
- **Application name:** Linklet.
- **Purpose:** discover responding hosts on the local IPv4 `/24`, show network
  and device details, test connectivity, and export a JSON report.
- **Implementation:** local web application. The backend is Node.js and the
  frontend uses HTML, CSS, and browser JavaScript. No npm dependencies are
  required. This implementation does not use Tkinter or Python.

### Main components

- `server.js`: local HTTP server; network-interface selection; bounded ICMP
  ping scan; reverse-DNS hostname lookup; account storage and authentication;
  role checks; network, scan-status, host-test, and access-control APIs.
- `access-control.js`: router/AP HTTP or command adapter, host-firewall
  fallback, and ARP/neighbor-table MAC lookup for block, unblock, and
  disconnect actions.
- `public/index.html`: loading screen, first-admin setup, login, user sign-up,
  admin and user dashboards, and account-management markup.
- `public/app.js`: authentication and dashboard interactions, scan polling,
  device list and map, host tests, account management, and JSON export.
- `public/styles.css`: responsive pixel-inspired interface styling.
- `README.txt`: startup, account, and network-operation notes.
- `data/linklet.db`: SQLite database created at runtime to store account
  metadata, salted password hashes, and access-action records. It is not a
  source-code file and must not be published with credentials.

The server binds to `127.0.0.1:3000` by default. `PORT` can change the port and
`LINKLET_DATA_DIR` can choose a different local account-data directory.

### Network behavior

- The backend chooses a local IPv4 address by using a UDP socket to determine
  the operating system's route; it does not send an application datagram for
  that selection. A local-interface fallback is used if route detection fails.
- The displayed range is the selected address's first three octets followed
  by `.0/24`.
- A scan checks host addresses 1 through 254 with up to 12 concurrent system
  `ping` processes. Progress and responding devices are made available while
  the scan runs.
- Reverse DNS is attempted for responding addresses. Missing or timed-out
  lookups are shown as `Unknown host`.
- The scan's device record contains hostname, IP address, response status,
  parsed latency when available, and a scan loss value. A single scan ping
  cannot establish a stable packet-loss rate.
- The selected-host diagnostic sends four pings and reports reachability,
  average parsed latency, and a loss percentage. The current implementation
  does **not** report maximum latency or per-attempt timings.
- Ping replies may be blocked by a host firewall. No reply is not proof that a
  device is absent.
- This is local discovery and ICMP testing, not a port scanner or a complete
  inventory of every device on a routed network.

### Accounts and authorization

- The first administrator is created through first-run setup. The username
  field defaults to `admin`; the operator chooses a password of at least 12
  characters.
- Public sign-up creates **user** accounts only. It becomes available after
  initial administrator setup and signs the new user in.
- An administrator can create user or additional administrator accounts from
  Account Management.
- Passwords are stored as salted scrypt hashes. Session cookies are HttpOnly
  and SameSite; sessions are held in memory and expire after eight hours.
- Administrators can scan and manage accounts. User accounts can check only
  the local computer's connection. Server-side route checks enforce these
  restrictions.
- Block, disconnect, and unblock are real administrator actions. Linklet first
  calls the configured router/AP HTTP adapter or command adapter. If that
  controller is not configured or fails, it falls back to the operating-system
  firewall. The fallback blocks traffic between the Linklet computer and the
  selected device only; a fallback disconnect is therefore reported as a
  block. Actions are recorded in the SQLite database.

### Report export and current limitations

The JSON export includes a timestamp, local IP and range, number of discovered
devices, device records, access-control records and enforcement mode, static
security recommendations, and a note describing the router/AP-first behavior.

The companion project brief lists maximum latency among the network statistics
and asks for a network-performance summary in the report. The current UI/API
does not calculate maximum latency or a multi-device performance summary.
Before claiming those requirements are implemented, either add and test them
in the application or identify them clearly as limitations and future work.
Access-control results must distinguish router/AP enforcement from the
host-firewall fallback; a fallback cannot disconnect a device from the network.

## 3. Final technical report outline

Use the required page template and chapter names. The prompts below are
writing guidance, not unsupported claims to copy verbatim.

### Front matter

Include the project title, student name, course/section, instructor, school,
and submission date. Follow the provided template. Add a table of contents if
the template or instructor requires one.

### Chapter 1 - Introduction

**Background:** Explain why observing local network devices and checking
connectivity can help with basic troubleshooting. Introduce the relevant
ideas: IPv4 addressing, `/24` networks, ICMP echo, latency, packet loss, and
reverse DNS. Cite technical references for networking claims.

**Problem statement:** Describe the specific need Linklet addresses: users
need a simple local view of responding devices and a repeatable connection
check. Do not invent incident counts, user surveys, or measured network
problems.

**Objectives:** Adapt these project objectives to the finished implementation:

1. Identify the selected local IPv4 address and display its `/24` range.
2. Discover responding hosts in that local range and display available
   hostname, IP, and latency information.
3. Test connectivity and summarize average latency and packet loss.
4. Export a timestamped JSON report with discovered-device data and
   recommendations.
5. Provide separate administrator and user workflows with server-enforced
   permissions.

State which objectives are fully met, partially met, or not met, based on the
tests in Chapter 4.

### Chapter 2 - System Design

**Architecture:** Describe the browser, local Node.js server, operating-system
`ping` command, reverse-DNS lookup, local SQLite account database, router/AP
access controller, host-firewall fallback, and JSON download.
Explain that all server HTTP traffic is bound to the local computer.

**Architecture diagram guide:** Draw these components and label the data
flows. Keep the account store separate from scan data, and show that the
browser creates the downloaded report from API data.

```mermaid
flowchart LR
  Browser[Browser UI<br/>HTML, CSS, JavaScript]
  Server[Node.js HTTP server<br/>127.0.0.1:3000]
  Accounts[(Local SQLite database<br/>accounts and access actions)]
  Router[Router/AP controller<br/>HTTP or command adapter]
  Firewall[Host firewall fallback]
  Ping[Operating-system ping]
  DNS[Reverse DNS]
  Download[JSON report download]
  Browser <-->|HTTP and JSON API| Server
  Server <--> Accounts
  Server -->|primary| Router
  Server -->|fallback| Firewall
  Server --> Ping
  Server --> DNS
  Browser --> Download
```

**Flowchart:** Include the real primary workflow. A suitable flow is:

```mermaid
flowchart TD
  Start([Open Linklet]) --> Status{Admin account initialized?}
  Status -->|No| Setup[Create first admin account]
  Setup --> Admin[Admin dashboard]
  Status -->|Yes| Login[Choose account type and sign in]
  Login --> Role{Account role}
  Role -->|Admin| Admin
  Role -->|User| User[User connection portal]
  Login -->|New user| Signup[Create user account]
  Signup --> User
  Admin --> Scan[Scan local /24]
  Scan --> Results[Review devices and test a host]
  Results --> Export[Export JSON report]
  User --> Test[Test this computer's connection]
```

**Use-case diagram:** Include actors and use cases, with role boundaries
clearly shown:

- **Administrator:** sign in; scan local network; review/filter devices; test
  a selected host; export a report; create user/admin accounts; block,
  disconnect, or unblock a device through the router/AP controller or host
  firewall fallback; sign out.
- **User:** sign up; sign in; view this computer's local address/range; test
  this computer's connection; sign out.
- **System setup:** create the first administrator before public sign-up is
  enabled.

Do not show public self-registration as an administrator use case.

### Chapter 3 - Implementation

**Tools and technologies:** Record the actual OS and `node --version` used for
the final test. The project requires Node.js 22.13 or newer and Windows'
built-in `ping` command. It uses Node.js built-in `http`, `crypto`, `dgram`,
`dns`, `child_process`, `fs`, `os`, `sqlite`, and web `fetch`, plus plain
browser HTML/CSS/JavaScript. There are no third-party npm dependencies.

**Source-code description:** Explain the modules listed in the fact sheet.
Describe the flow from browser request to server route to ping/reverse-DNS
work and JSON response. Include short, relevant excerpts only if permitted by
the template; do not paste entire source files.

**Authentication and safety:** Explain the first-admin setup, user-only public
sign-up, administrator-created accounts, salted password hashes, in-memory
sessions, and server-side authorization. Explain that block/disconnect actions
require an administrator, use the configured router/AP controller first, and
fall back to the local host firewall when the controller is unavailable.

**Installation and startup:** Follow the current README:

```text
node server.js
```

Open `http://127.0.0.1:3000`. On first use, set up the admin account. Record
the exact steps and any firewall permission required for ICMP responses.

### Chapter 4 - Results and Testing

Add screenshots captured from the actual application. Redact passwords,
session tokens, and any private information that should not appear in the
submitted report. Useful evidence includes:

1. First-run admin setup or login screen, with no password visible.
2. Admin dashboard showing the selected local range and scan progress.
3. Discovered-device list after a completed scan.
4. Selected-device details and a completed connectivity test.
5. JSON export opened in a text editor, with sensitive local details redacted
   if required.
6. User sign-up and the user connection portal.
7. Admin account-management list showing roles, not passwords.

Use real results from the machine and network used for final testing. Record
date/time, operating system, Node.js version, local-network conditions, and
whether firewalls may have blocked replies. Replace all `TBD` entries:

| Measurement | How to record it | Result |
|---|---|---|
| Scan duration | Start scan to completion; record elapsed seconds. | TBD |
| Scan coverage | Confirm the progress counter reaches 254 of 254. | TBD |
| Devices found | Record the final count and compare with known test devices. | TBD |
| Host test | Record attempts, reachable replies, average reported latency, and loss. | TBD |
| Hostname lookup | Record resolved names and unresolved results. | TBD |
| Report export | Confirm file downloads, parses as JSON, and contains expected fields. | TBD |
| Account permissions | Verify admin-only routes reject a user account. | TBD |

Use a test table with reproducible steps and actual outcomes:

| ID | Test | Expected result | Actual result / evidence |
|---|---|---|---|
| T1 | Start with no account data. | First-admin setup is shown; username defaults to `admin`. | TBD |
| T2 | Submit matching valid admin credentials. | Admin dashboard opens and account is persisted as a hash. | TBD |
| T3 | Use public sign-up after setup. | New account receives the user role and opens the user portal. | TBD |
| T4 | Try to sign up with an existing username. | Duplicate account is rejected with a clear message. | TBD |
| T5 | Sign in with an incorrect selected role. | Login is rejected. | TBD |
| T6 | Attempt administrator-only API actions as a user. | Server rejects access. | TBD |
| T7 | Start an administrator scan. | Progress advances through 254 addresses; responders appear. | TBD |
| T8 | Test the user's own connection. | Four-ping diagnostic returns reachability, average latency, and loss. | TBD |
| T9 | Test a different local host as a user. | Server rejects the request. | TBD |
| T10 | Export a report. | Valid timestamped JSON downloads with the required current fields. | TBD |
| T11 | Use block/disconnect/unblock controls with a mock router API. | Request reaches the router/AP adapter and the action is recorded. | TBD |
| T12 | Use the controls with the router/AP adapter unreachable. | The host-firewall fallback is used and the result is labeled as a fallback. | TBD |

Discuss limitations alongside results: ICMP filtering can create false
negatives; reverse DNS may return no name; only the selected `/24` is scanned;
and maximum latency/performance aggregation is not currently implemented.
Do not claim a performance improvement unless you measured a before-and-after
comparison.

### Chapter 5 - Conclusions and Recommendations

Summarize what Linklet demonstrably does, which objectives were met, and what
the test results show. Recommendations may include adding maximum-latency
tracking and a summarized report, improving the handling of ICMP-filtered
hosts, adding account recovery, and evaluating on more than one network. Label
these as future work unless implemented and tested.

### References

Cite the two course documents and any technical sources actually used. Use the
style required by your instructor and cite claims in the report body. Possible
technical references to verify and cite:

- Node.js v18 API documentation: <https://nodejs.org/docs/latest-v18.x/api/>
- RFC 792, *Internet Control Message Protocol*: <https://www.rfc-editor.org/rfc/rfc792>
- RFC 1918, *Address Allocation for Private Internets*: <https://www.rfc-editor.org/rfc/rfc1918>
- OWASP Password Storage Cheat Sheet:
  <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>

Only list sources that you consulted. Add an access date for web references if
your citation style requires it.

## 4. Presentation and video checklist

### Slides (10-15)

Use the assignment's suggested order and add detail only if it fits the time:

1. Title and team/student information.
2. Project overview.
3. Problem addressed.
4. Objectives.
5. Methodology and tools.
6. System/network architecture.
7. Features and role permissions.
8. Live or recorded application demonstration.
9. Testing method and results.
10. Limitations and security notes.
11. Conclusion and recommendations.
12. References, if needed.

### Demonstration video (5-10 minutes)

- Wear formal attire as required.
- Show application startup and first-run/login flow without revealing passwords.
- Demonstrate an admin scan, device details, host test, and JSON export.
- Demonstrate user sign-up/login and the user-only connection check.
- Explain the test results and limitations.
- Show the final output and close with the conclusion.
- Keep account credentials, session cookies, and other secrets off-screen.

## 5. Packaging checklist

Create the required archive using the exact naming pattern:

```text
LASTNAME_FIRSTNAME_FINALPROJECT.zip
├── SourceCode/
├── Presentation/
├── VideoDemo/
└── README.txt
```

Submit `Documentation/` separately through Teams; do not put it in the ZIP.
Include the application source, startup instructions, final slides, and
demonstration video. Do not include passwords, session data, or a populated
`data/linklet.db` (or legacy `data/accounts.json`) file in the submitted
source package.

## 6. Copy-ready prompt for drafting the report

Replace the bracketed fields and attach your real screenshots and test results
before using this prompt:

> Write an 8-12 page final technical report for my individual CCS 234 project,
> **Network Monitoring and Performance Analysis System**, implemented as
> **Linklet**. Follow the chapter order in the ALA CCS 234 finals handout:
> Chapter 1 Introduction (background, problem statement, objectives);
> Chapter 2 System Design (network architecture, flowchart, use-case diagram);
> Chapter 3 Implementation (tools used, source-code description); Chapter 4
> Results and Testing (screenshots, repeatable test cases, performance
> evaluation); Chapter 5 Conclusions and Recommendations; and References.
>
> Project facts: Linklet is a local web application with a Node.js backend and
> HTML/CSS/JavaScript frontend. It detects a local IPv4 address, displays the
> corresponding `/24`, checks 254 host addresses with up to 12 concurrent
> operating-system `ping` processes, attempts reverse-DNS lookups, runs
> four-ping host diagnostics, and exports timestamped JSON. The first admin
> account is created through first-run setup; public sign-up creates users
> only; admins can create additional accounts. Passwords are stored as salted
> scrypt hashes. User accounts can test only this computer's connection.
> Block, disconnect, and unblock actions require an administrator and use a
> configured router/AP controller first, with a host-firewall fallback.
>
> Use only these verified test conditions and results:
> [OS and version], [Node.js version], [test date], [network conditions],
> [scan time and number of responding hosts], [latency/loss results],
> [test-table outcomes], and [screenshots]. If a value is missing, leave a
> clearly marked placeholder or ask me; do not invent data, performance claims,
> device details, user research, or citations. The current code does not
> calculate maximum latency or an aggregate network-performance summary; do
> not claim otherwise. Describe these as limitations unless I provide updated
> implementation and test evidence.
>
> Follow the instructor's supplied page template and formatting instructions:
> Times New Roman, 12 point, fully justified, double-spaced, and the specified
> bold/italic/underline styling. Cite the ALA handout, the companion project
> brief where relevant, and technical sources actually consulted. Produce
> formal, clear technical writing and include captions for every figure/table.
