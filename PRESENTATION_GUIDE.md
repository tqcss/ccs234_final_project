# Linklet Presentation Guide for ChatGPT

Use this guide to ask ChatGPT to draft the CCS234 final-project presentation. Attach the course brief and rubric PDFs, this guide, and any screenshots, demo results, or team details that should appear. The course brief takes precedence over the suggested structure below.

## Copy-and-paste prompt

```text
Help me create a clear, accurate presentation for my CCS234 final project.

First, read the attached course brief/rubric and identify the required presentation
length, sections, deliverables, and grading criteria. Follow those requirements
over any suggestions in the project guide. If a requirement is unclear or
conflicts with the available project evidence, flag it instead of guessing.

The project is Linklet, a local web-based network monitor. Use the attached
PRESENTATION_GUIDE.md and project materials as the source of truth. Do not invent
features, test results, performance claims, team details, or implementation
details. Clearly mark any missing information as [NEEDS INPUT].

Important accuracy check: the supplied source code describes network monitoring
and access control; it does not show a computer-vision or machine-learning
feature. Do not describe Linklet as using computer vision unless I provide
additional implementation evidence. If the assignment requires a computer-vision
component, point out this mismatch and ask me for the relevant component or
project materials before making that claim.

Create:
1. A slide-by-slide outline that satisfies the rubric.
2. Concise on-slide text, with a speaker script and suggested visual for each
   slide.
3. A short live-demo sequence and a fallback plan if network scanning or access
   control is unavailable.
4. A final checklist of facts, screenshots, measurements, and team details I
   still need to supply.

Keep slides readable and presentation-friendly: one main message per slide,
short bullets, explain technical terms, and use diagrams or actual screenshots
where they communicate better than paragraphs. Do not put unsupported numbers
on slides. Use [NEEDS INPUT] for missing values rather than estimating them.
```

## Verified project facts

- **Name and purpose:** Linklet is a local web-based network monitor.
- **Admin experience:** An administrator can scan the local `/24` IPv4 range for
  ping-responsive hosts, view responding devices and their hostnames, filter the
  list, inspect a selected device, run a test, export a report, manage accounts,
  and request device access actions.
- **User experience:** A regular user can view this computer's local address and
  run a connection test for this computer. The API restricts user tests to the
  machine running Linklet.
- **Network test:** A test makes four ping attempts and reports reachability,
  average latency when available, and packet loss. A scan checks 254 host
  addresses with up to 12 concurrent pings and lists hosts that respond.
- **Access control:** Admins can request `block`, `unblock`, or `disconnect`.
  Linklet can use a configured router/AP HTTP or command adapter, with a
  supported host-firewall fallback. The fallback acts on traffic between the
  Linklet computer and the selected device; it is not the same as disconnecting
  that device from the whole router/network. Actual router actions depend on
  configuration and environment.
- **Accounts and storage:** The first-run flow creates an admin account; user
  sign-up is available after admin setup. Accounts and access-action records
  are stored in SQLite. Passwords are processed with `scrypt`.
- **Deployment boundary:** The server listens on `127.0.0.1` by default, so the
  supplied configuration is local to the computer running it.
- **Important course-fit caveat:** The inspected application code does not show
  computer-vision, image-processing, or machine-learning functionality. Do not
  claim those capabilities based only on the current repository. If the course
  requires a vision component, provide its code, results, or a clear explanation
  of how it connects to Linklet before including it.

## Suggested slide flow

Adjust this to the course brief, time limit, and rubric; it is not a substitute
for their requirements.

1. **Title** — Linklet, project/team names, course, and date. Add team details.
2. **Problem and motivation** — Describe the specific user problem Linklet
   addresses. Support it with the team's actual context, not a generic claim.
3. **Goals and scope** — State intended users and what is in/out of scope;
   distinguish local monitoring from whole-network/router management.
4. **Solution overview** — Show the admin and user workflows with a simple
   system or user-flow diagram.
5. **How it works** — Explain local IP/subnet discovery, ping-based scanning,
   four-attempt connection checks, and the reported measurements.
6. **Features and interface** — Use real screenshots of the dashboard, device
   list, connection test, and/or account/access controls.
7. **Architecture and implementation** — Show browser UI → Node.js HTTP API →
   network utilities / SQLite / optional router adapter or host firewall.
8. **Security, limitations, and trade-offs** — Explain role restrictions,
   password hashing, local-only binding, local `/24` scope, ping visibility
   limitations, and the limits of firewall fallback.
9. **Testing and results** — Use only actual test cases, screenshots, observed
   outputs, and measurements supplied by the team. Separate implemented
   behavior from tested behavior.
10. **Conclusion and next steps** — Summarize what was achieved, known
    limitations, and realistic improvements.

Combine or remove slides to meet the required duration. Reserve time for a live
demo only if the assignment format allows it.

## Demo plan

1. Start the app and show its first-run setup or sign-in screen without exposing
   a real password.
2. Sign in as an admin and point out the local address and network range.
3. Start a scan and show the progress indicator and any responding devices.
4. Select a discovered host and run a test; explain that results depend on ping
   responses and network conditions.
5. Show the user portal, if a user account and time are available.
6. Demonstrate access control only on an authorized lab device/network and only
   when the router adapter or firewall fallback is configured. Explain which
   mechanism is active before triggering an action.

**Fallback:** Prepare screenshots or a short recording from a successful run.
Some devices do not respond to ping, a scan may find no hosts, and router or
firewall actions may not be configured or permitted in the presentation
environment. Never imply that a non-working demo proves the feature works.

## Visual direction

- Use the app's existing visual identity: warm off-white, muted blue, deep
  blue, and a restrained peach accent.
- The interface uses a pixel-inspired, technical style; use it as a subtle
  motif, while keeping slides clean and readable.
- Prefer actual Linklet screenshots and a clearly labeled architecture/workflow
  diagram. Do not fabricate interface screenshots or data.
- Keep diagrams simple: distinguish the Linklet host, local devices, optional
  router/AP integration, and the host-firewall fallback.

## Before presenting

- Check every required rubric item against the course brief.
- Replace every `[NEEDS INPUT]` with verified team/project information or remove
  that claim.
- Add genuine screenshots and test evidence; hide credentials, private IP/MAC
  details, and other sensitive information where appropriate.
- Verify that the demo environment is authorized and supports the features
  being demonstrated.
- Confirm that all claims distinguish **implemented**, **configured**, and
  **tested** behavior.
