# Ocula — Visual System and Frontend Design

> **Status:** Batch 0 — design architecture.
> **Visual authority:** the EcoLearn dashboard composition described in [`ecolearn-dashboard-spec.md`](../ecolearn-dashboard-spec.md), reinterpreted for a professional network observatory. The referenced screenshot is not present in the repository; the written spec is the current authority.
> **Product palette authority:** [`AGENTS.md`](../AGENTS.md) §5.
> **Last updated:** 2026-11-29

---

## 1. Design intent

Ocula should read as a **minimal editorial network observatory**: a bright, quiet workspace framed by a solid black sidebar, with lavender used for interface chrome and data, mint for healthy/live states, and small blush/warning/critical accents for status. It must feel designed for networking — precise, technical, and calm — not like a generic SaaS dashboard.

Three rules govern every screen:

1. **Black is emphasis.** The sidebar, primary actions, active toggles, and selected states are the only solid black masses.
2. **Lavender is chrome and data.** Controls, tiles, chart lines, and selection backgrounds use lavender. It is not a decorative wash.
3. **Mint, warning, and critical are status.** They mark online, attention, and failure. They never fill large areas.

The interface is desktop-first, asymmetric, and data-dense without being cramped. Empty space is used deliberately; cards are flat tinted surfaces with thin borders, not floating glass panels.

---

## 2. Design tokens

### 2.1 Color

| Token | Value | Use |
| --- | --- | --- |
| `--ocula-bg` | `#FFFFFF` | Main workspace, cards on white |
| `--ocula-sidebar` | `#080808` | Sidebar, primary buttons, active toggles |
| `--ocula-text` | `#101010` | Primary text, headings |
| `--ocula-text-secondary` | `#777777` | Subtitles, metadata, inactive labels |
| `--ocula-text-tertiary` | `#9A9AA3` | Placeholder, disabled text |
| `--ocula-surface` | `#F7F7FA` | Page sections, table headers, input backgrounds |
| `--ocula-surface-strong` | `#F1F1F6` | Hover on surface, skeletons |
| `--ocula-border` | `#EAEAEA` | Thin borders, dividers |
| `--ocula-border-strong` | `#D9D9E0` | Focused inputs, selected outlines |
| `--ocula-lavender` | `#E5E3FF` | Tiles, pills, selected rows, chart fills |
| `--ocula-lavender-soft` | `#F3F2FF` | Card backgrounds, hover fills |
| `--ocula-lavender-accent` | `#A8A3F0` | Chart lines, active indicators |
| `--ocula-lavender-deep` | `#5148A8` | Links, selected text, deep accents |
| `--ocula-mint` | `#B8F5CE` | Online, healthy, active nav dot, badges |
| `--ocula-mint-deep` | `#1F7A4D` | Text/icons on mint |
| `--ocula-warning` | `#F5D9A8` | Warning badges, degraded states |
| `--ocula-warning-deep` | `#8A5A12` | Text/icons on warning |
| `--ocula-critical` | `#F2B9B9` | Critical badges, errors |
| `--ocula-critical-deep` | `#A33A3A` | Text/icons on critical |
| `--ocula-info` | `#DCE7FF` | Informational badges |
| `--ocula-info-deep` | `#2F4F9E` | Text/icons on info |
| `--ocula-overlay` | `rgba(8, 8, 8, 0.42)` | Modal backdrop |

**Status mapping:** `online/healthy/ready → mint`; `warning/degraded/interrupted → warning`; `critical/offline/failed → critical`; `unknown/unavailable → surface + secondary text`. Color is never the only signal; every status also has a label and an icon.

**Chart palette:** `#A8A3F0` (primary line), `#5148A8` (secondary/comparison), `#B8F5CE` (success/throughput), `#F5D9A8` (warning), `#F2B9B9` (critical), `#D9D9E0` (grid/empty). Maximum five series per chart; beyond that, aggregate into "Other".

### 2.2 Typography

| Role | Font | Size / weight | Use |
| --- | --- | --- | --- |
| Display / page title | Poppins | 24 px / 600 | Page titles ("Network Overview") |
| Section heading | Poppins | 18–20 px / 600 | Card and section titles |
| Card title | Poppins | 15–16 px / 600 | Device/alert/report titles |
| Body | Inter | 13–14 px / 400 | Standard interface text |
| Label | Inter | 12–13 px / 500 | Form labels, table headers |
| Meta | Inter | 11–12 px / 400 | Subtitles, timestamps, captions |
| Technical | IBM Plex Mono | 12–13 px / 400–500 | IPs, CIDR, ports, MACs, timestamps, measurements |
| Metric | Poppins | 28–36 px / 600 | Health score, large counters |
| Badge | Inter | 10–11 px / 600 | Severity and status pills |

Rules:

- Headings use Poppins; everything else uses Inter unless it is a technical value.
- Use `font-variant-numeric: tabular-nums` for tables and metrics.
- Letter spacing: `-0.01em` on large headings, `0` elsewhere.
- Line height: 1.2 for headings, 1.45 for body, 1.3 for tables.
- Never use more than three type sizes in a single card.

### 2.3 Spacing and layout

| Token | Value |
| --- | --- |
| `--space-1` | 4 px |
| `--space-2` | 8 px |
| `--space-3` | 12 px |
| `--space-4` | 16 px |
| `--space-5` | 20 px |
| `--space-6` | 24 px |
| `--space-8` | 32 px |
| `--space-10` | 40 px |
| `--space-12` | 48 px |

- 8 px grid; 4 px allowed for icon/text alignment.
- Sidebar: 240 px expanded, 72 px collapsed.
- Top bar: 64 px.
- Content padding: 28 px (main), 24 px (right rail).
- Card padding: 20–24 px; compact cards 16 px.
- Section gap: 24–32 px; page section gap: 40 px.
- Right rail: 280–300 px on Overview; absent or collapsed on dense pages.
- Minimum window: 1100 × 720; default 1440 × 900.

### 2.4 Shape, border, and elevation

| Token | Value |
| --- | --- |
| `--radius-sm` | 8 px (pills, inputs, badges) |
| `--radius-md` | 12 px (buttons, small cards) |
| `--radius-lg` | 16 px (cards, panels) |
| `--radius-xl` | 20 px (feature cards, modals) |
| `--radius-full` | 999 px (avatars, dots, primary CTA) |
| `--border` | 1 px solid `#EAEAEA` |
| `--shadow-xs` | `0 1px 2px rgba(16,16,16,0.04)` |
| `--shadow-sm` | `0 4px 12px rgba(16,16,16,0.05)` |
| `--shadow-md` | `0 12px 32px rgba(16,16,16,0.08)` |

Cards are flat tinted or white surfaces with a 1 px border. Shadows are reserved for modals, dropdowns, and the hover lift on interactive cards (`translateY(-1px)`). No glassmorphism, no heavy drop shadows, no gradients.

### 2.5 Motion

- Standard transition: 150 ms `ease-out`.
- Toggles: 180 ms.
- Chart tooltip: 120 ms.
- Modal/drawer: 200 ms.
- Respect `prefers-reduced-motion: reduce`; disable transforms and non-essential animation.
- No looping/decorative animation except a subtle pulse on the live-status dot (and only when live updates are active).

### 2.6 Iconography

- **Primary:** Google Material Symbols Rounded, self-hosted via `material-symbols/rounded.css`.
- **Supplement:** Lucide React for symbols missing from Material Symbols.
- Sizes: 16 px inline, 20 px navigation, 24 px card headers, 28–32 px feature tiles.
- Stroke/weight: Material Symbols weight 400–500; Lucide stroke 1.75.
- Icons are paired with text labels in navigation and primary actions. Icon-only buttons require `aria-label` and a tooltip.

### 2.7 Fonts and assets

Bundled locally with Fontsource:

```ts
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/ibm-plex-mono/400.css";
import "material-symbols/rounded.css";
```

No runtime requests to Google Fonts. License files (OFL for fonts, Apache 2.0 for Material Symbols) are included in `THIRD_PARTY_NOTICES.md`.

### 2.8 Tailwind token mapping

```css
@import "tailwindcss";

@theme {
  --color-bg: #ffffff;
  --color-sidebar: #080808;
  --color-ink: #101010;
  --color-muted: #777777;
  --color-surface: #f7f7fa;
  --color-border: #eaeaea;
  --color-lavender: #e5e3ff;
  --color-lavender-soft: #f3f2ff;
  --color-lavender-accent: #a8a3f0;
  --color-lavender-deep: #5148a8;
  --color-mint: #b8f5ce;
  --color-warning: #f5d9a8;
  --color-critical: #f2b9b9;

  --font-display: "Poppins", ui-sans-serif, system-ui, sans-serif;
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;

  --radius-card: 16px;
  --radius-panel: 20px;
}
```

Non-Tailwind contexts (charts, React Flow, native inputs) consume the same values through CSS custom properties in `styles/tokens.css`.

---

## 3. Application shell

### 3.1 Sidebar (240 px, `#080808`)

```
┌──────────────────────────────┐
│  ◉ Ocula                     │  logo: ring of 8 dots + wordmark
│  Network Observatory         │  muted 10 px subtitle
│                              │
│  ● Overview                  │  active: mint dot + white 15 px
│                              │
│  MONITOR                     │  section label, 10 px, uppercase, muted
│    Discovery                 │
│    Monitoring                │
│    Diagnostics               │
│                              │
│  ANALYZE                     │
│    Port Scanner              │
│    Traffic Analyzer          │
│    Security                  │
│    Topology                  │
│                              │
│  OPERATE                     │
│    Alerts               [3]  │  mint badge
│    Reports                   │
│    History                   │
│                              │
│  ─────────────────────────   │  subtle divider
│  Settings                    │
│                              │
│  ┌────────────────────────┐  │
│  │ (avatar) Admin         │  │  user block
│  │ @admin · Administrator │  │
│  └────────────────────────┘  │
└──────────────────────────────┘
```

- Logo: a ring of eight small white dots (network nodes) with one mint dot; wordmark "Ocula" in Poppins 18 px 600.
- Navigation rows: 40 px tall, 20 px icon, 14 px label, 12 px gap. Hover: `rgba(255,255,255,0.06)`. Active: mint 8 px dot in place of the icon plus white text; no filled background.
- Alerts badge: mint pill with black count, right-aligned.
- User block: 36 px avatar (initials or abstract line mark), name 13 px white, role 11 px muted, mint online dot.
- Guest: show a "Guest" badge and hide the user block's role line; replace with "Read-only session".
- Collapsed (72 px): icons only, tooltips on hover, logo becomes the ring mark.
- The sidebar is fixed; the main area scrolls independently. No horizontal scroll in the sidebar.

### 3.2 Top bar (64 px)

Left cluster:

- Page title (Poppins 20–24 px 600) and a one-line context subtitle (Inter 12 px muted).
- Optional breadcrumb for Settings subpages.

Right cluster:

- Date/time range pill (lavender-soft, 12 px, chevron) on pages with time-series data.
- Refresh icon button (spins only while a manual refetch is active).
- Live status pill: mint dot + "Live" or warning dot + "Paused".
- Notification bell with an unread dot (opens the alerts drawer).
- Contextual primary action: a lavender circle with a black "+" (new discovery, scan, capture, report) or a labeled black button for the current page. Hidden for Standard/Guest when the action is admin-only.
- User menu: display name, role, "Change password", "Sign out".

The top bar never contains global search in v1. Filters live in the page's contextual toolbar to avoid a fake "search everything" control.

### 3.3 Contextual toolbar

Below the top bar, each module has a 48–56 px toolbar with filters and actions: interface selector, CIDR input, severity filter, status tabs, date range, export. The toolbar uses a white background with a bottom border and wraps at narrow widths.

### 3.4 Right rail (Overview)

280–300 px, white, separated by whitespace rather than a divider. Contains:

1. Alerts (the "Todo List" analog): open alerts with severity dots, acknowledge checkboxes (Admin), "View all".
2. Live session card (the "Team Meeting" analog): active monitoring session, target, interval, participants = monitored devices, "Open" and "Stop" actions.
3. Capture library card (the "Knowledge Base" analog): a pale lavender card with a subtle network-line motif and real counts ("12 captures · 340 MB"), linking to Traffic.
4. System status pill (the "Support" analog): full-width black pill with a mint dot and "System healthy" or the degraded reason; opens Settings → Dependencies.

### 3.5 Responsive behavior

| Width | Layout |
| --- | --- |
| ≥ 1440 px | Sidebar 240 px + main + right rail 300 px |
| 1100–1439 px | Sidebar 240 px + main; right rail moves below the main column as a two-column band |
| < 1100 px | Sidebar collapses to 72 px; main full width; right-rail cards stack |

The application is desktop-only; below 900 px it remains usable but is not a supported target. No mobile navigation pattern is required.

---

## 4. Component inventory

### 4.1 Primitives (`components/ui`)

| Component | Variants | Notes |
| --- | --- | --- |
| `Button` | primary (black), secondary (lavender-soft), ghost, danger, icon | 36 px default, 32 px compact, 44 px large. Focus ring 2 px lavender-deep. |
| `IconButton` | ghost, filled, danger | Requires `aria-label` + tooltip. |
| `Card` | white, surface, lavender, flat, interactive | 16 px radius, 1 px border, 20–24 px padding. |
| `StatTile` | default, mint, warning, critical, lavender | Label, value, delta, sparkline slot. |
| `Pill` | neutral, mint, warning, critical, lavender, info | 8 px radius; optional leading dot/icon. |
| `Badge` | count, status, severity | Tabular numerals. |
| `Dropdown` | single, multi, async | Lavender-soft trigger; keyboard navigable. |
| `Input` / `Textarea` / `Select` | default, error, disabled, with prefix/suffix | 8 px radius; mono variant for IP/port. |
| `Toggle` | on/off, disabled | Black track when on, gray when off; 180 ms. |
| `Checkbox` | unchecked, checked, indeterminate | 14 px, 3 px radius, black fill when checked. |
| `Tabs` | underline, pill | Underline for page sections; pill for filters. |
| `Table` | default, compact, sticky header | Sortable headers, row selection, empty slot. |
| `Modal` | sm/md/lg, confirm, form | Focus trap, Escape closes, overlay `rgba(8,8,8,0.42)`. |
| `Drawer` | right, detail, filter | 420–560 px; used for device/alert/finding details. |
| `Toast` | info, success, warning, error | Bottom-right, 5 s auto-dismiss, pause on hover. |
| `Tooltip` | top/bottom/left/right | 200 ms delay; black background, white text. |
| `ProgressBar` | determinate, indeterminate, segmented | Lavender fill; mint when complete. |
| `Skeleton` | text, card, table, chart | `#F1F1F6` shimmer disabled under reduced motion. |
| `EmptyState` | default, permission, unavailable | Icon, title, explanation, action. |
| `ErrorState` | inline, full-page | Message, request ID, retry. |
| `SearchInput` | default, with filter button | 36 px; never a global command palette in v1. |
| `DateRangePicker` | presets + custom | Presets: 1 h, 24 h, 7 d, 30 d, 90 d. |
| `CopyButton` | inline | Copies IP/MAC/CIDR; toast confirmation. |
| `MonoValue` | IP, port, MAC, timestamp, metric | IBM Plex Mono, tabular. |
| `PermissionGate` | hide/disable | Consumes the permission list; never a security boundary. |

### 4.2 Charts (`components/charts`)

| Component | Use |
| --- | --- |
| `LatencyChart` | RTT avg/min/max over time; thin lavender line, soft area fill, no vertical grid. |
| `ThroughputChart` | Upload/download area or line chart; mint/lavender. |
| `LossChart` | Packet loss % bars; warning/critical colors above thresholds. |
| `HealthGauge` | Radial score with component breakdown; the "Work-Life" donut analog. |
| `HealthDistribution` | Donut of Excellent/Good/Fair/Degraded/Critical device counts. |
| `ProtocolDonut` | Traffic protocol distribution. |
| `Sparkline` | 40 px trend in stat tiles. |
| `TimelineStrip` | Horizontal network events with a scrubber (the "Events Timeline" analog). |
| `TopologyGraph` | React Flow canvas with radial layout and custom nodes. |
| `ChartTooltip` | Black rounded tooltip with mono values. |

Chart rules:

- Horizontal dotted gridlines only (`#EAEAEA`), no vertical gridlines unless the x-axis is categorical.
- Axis labels use IBM Plex Mono 10–11 px, muted.
- No 3D, no gradients, no more than five series.
- Tooltips show the exact value, unit, and UTC/local timestamp.
- Empty charts show an `EmptyState`, never a flat line at zero.
- Unavailable metrics show a dashed border and a reason, not a zero.

### 4.3 Domain components (`components/domain`)

| Component | Use |
| --- | --- |
| `InterfaceCard` | Interface name, addresses, gateway, DNS, status, monitoring toggle. |
| `DeviceTable` | IP, MAC, hostname, vendor, type, status, last seen, actions. |
| `DeviceDrawer` | Addresses, ports, findings, alerts, notes, edit form. |
| `DiscoveryProgress` | Scanned/total, found, current host, cancel. |
| `SessionCard` | Monitoring session target, interval, status, sparkline, controls. |
| `MetricSummary` | RTT avg/min/max, loss, jitter, throughput. |
| `ToolCard` | Diagnostic tool name, description, availability, run action. |
| `DiagnosticResult` | Structured result renderer per tool kind. |
| `ScanForm` | Target, port spec, protocol, timeout, concurrency, banner toggle. |
| `ScanResultsTable` | Port, protocol, state, service, banner, response time. |
| `PacketTable` | Virtualized live/historical packet list with filters. |
| `ProtocolStats` | Donut + legend + top talkers. |
| `FindingCard` | Severity, confidence, category, device, recommendation. |
| `AlertRow` | Severity, rule, device, time, status, acknowledge. |
| `AlertRulesPanel` | Rule toggles, thresholds, cooldowns. |
| `ReportCard` | Type, format, period, status, size, download. |
| `HistoryTable` | Unified rows with type chip, title, severity, time. |
| `TaskProgress` | Kind, percent, message, cancel. |
| `CapabilityNotice` | Unavailable feature, reason, remedy. |
| `GuestBadge` | Persistent read-only indicator. |

---

## 5. Page compositions

### 5.1 Authentication

**Login**

- Split screen: left 42% black panel with the Ocula ring mark, a subtle node-line pattern, and the line "Observe. Diagnose. Understand."; right 58% white with the form.
- Form: username, password, "Sign in" black button, "Continue as guest" ghost button, and a muted "Local-only application · no cloud account" note.
- Error: inline red text above the button; no field-level username enumeration.
- Footer: app version and "Backend: connected" status dot.
- No "forgot password" link: password resets are performed by an Admin. The login screen explains this in a muted note.

**First-run setup**

- Same split layout, with a three-step indicator: "Create administrator" → "Review network" → "Ready".
- Step 1: username, display name, password, confirm password, password strength meter, and a note that there are no default credentials.
- Step 2: detected interfaces, default interface selector, default scan CIDR, and capability summary.
- Step 3: summary + "Enter Ocula". The setup call happens before step 3; failures keep the user on step 1.

**Guest entry**

- A single click from the login screen. The shell loads with a mint "Guest" badge, all run/export actions hidden, and a banner: "You are viewing Ocula in read-only guest mode."

### 5.2 Overview (asymmetric dashboard)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Top bar: Network Overview · last updated 14:05:12      [24h ▾] [Live] [+]   │
├───────────────────────────────────────────────────┬──────────────────────────┤
│ Quick access: Devices 42 · Sessions 2 · Reports 4 │  Alerts                  │
│ [lavender tiles with icon + count + open]         │  ● High latency 14:21    │
│                                                   │  ● New device 13:58      │
│ ┌─────────────────────────────────────────────┐   │  ○ ...                   │
│ │ Network health          86 / Good           │   │  View all                │
│ │ [gauge]  latency 92 · loss 100 · jitter 88  │   ├──────────────────────────┤
│ │ availability 88 · stability 90 · security 76│   │  Live session            │
│ └─────────────────────────────────────────────┘   │  router · 5s · 2 devices │
│                                                   │  [Open] [Stop]           │
│ ┌─────────────────────────────────────────────┐   ├──────────────────────────┤
│ │ Performance                    [1h 24h 7d]  │   │  Event timeline          │
│ │  RTT ─────╱╲──────  Loss ····                │   │  ● 14:02 discovery done  │
│ │  [M T W R F S U] day pills                   │   │  ● 13:58 device online   │
│ └─────────────────────────────────────────────┘   │  [scrubber]              │
│                                                   ├──────────────────────────┤
│ Interfaces                                        │  Capture library         │
│ [eth0 card] [wlan0 card] [lo card]                │  12 captures · 340 MB    │
│                                                   │  [subtle network motif]  │
│                                                   ├──────────────────────────┤
│                                                   │  [● System healthy]      │
└───────────────────────────────────────────────────┴──────────────────────────┘
```

- The quick-access row uses three 48 px rounded-square lavender tiles with descending saturation and a small lavender "+" action.
- Health card: large score, classification pill, six component rows with mini bars, explanation text, and a "Details" link.
- Performance card: Recharts line/area chart, range pills, selected point tooltip, and day-of-week pills beneath (the reference's M/W dots).
- Interface cards: 3-up grid, each with name, IP/CIDR, gateway, status dot, and a monitoring toggle (Admin only; Standard sees a static status).
- Right rail: alerts, live session, event timeline, capture library, system status pill.
- All numbers are real; an empty install shows "No devices discovered yet" with a "Run discovery" CTA for Admin.

### 5.3 Discovery

- Toolbar: interface selector, CIDR input (prefilled from the interface), method checkboxes (ARP, ICMP, NDP), "Start discovery" black button, "Export CSV" (Admin).
- Main: progress panel (scanned/total, found, current host, elapsed, cancel), then the device table with search, online filter, vendor/type filters, and column sorting.
- Right rail: discovery summary donut (device types), duplicate IP warning card, recent sessions list.
- Device row click opens the device drawer; edit actions are Admin-only.
- Empty state: "No discovery sessions yet. Start with the detected subnet." with the interface/CIDR prefilled.
- Unavailable state: if ARP/ICMP is unavailable, the start button is disabled with a capability notice and remedy.

### 5.4 Monitoring

- Left column: session list (running first, then paused/stopped), each with target, interval, status, and a sparkline.
- Main: selected session header (target, interface, started, interval), four stat tiles (RTT avg, loss, jitter, throughput), latency chart, loss/jitter chart, and a live status strip.
- Controls: Start session (modal), pause/resume/stop (Admin), interval selector.
- Right rail: active sessions summary and alert thresholds card.
- Live updates: WebSocket; if disconnected, a "Live updates paused" banner with a manual refresh.
- Empty state: "No monitoring sessions. Start one to see live latency and loss."

### 5.5 Diagnostics

- Layout: a 2-column tool workspace. Left: grouped tool cards (Connectivity: Ping, Continuous ping, Traceroute; Name & address: DNS, Reverse DNS; Tables: ARP, Neighbors, Routes, Interfaces; Transport: TCP, UDP, MTU; Calculators: IPv4, IPv6).
- Right: selected tool form + result panel. Result panel renders tool-specific structured output (reply table, hop table, DNS records, port state, subnet breakdown).
- Below: diagnostic history table with kind, target, status, duration, time, and "Open".
- Running tasks show a progress bar and Cancel.
- Calculators are available to all roles; network operations are Admin-only and hidden for Standard/Guest.
- Unavailable tools show a `CapabilityNotice` with the reason and remedy (for example, "Traceroute requires the system traceroute utility or raw socket permission").

### 5.6 Port Scanner

- Top: scan form card (target, port spec with common-port quick picks, protocol, timeout, concurrency, banner grab toggle) and a "Start scan" button.
- Main: results table (port, protocol, state, service, banner, response time) with filters (state, protocol, port range, search) and a summary strip (open, closed, filtered, scanned).
- Right rail: common ports card, recent scans, and a risk hint card (for example, "Telnet is considered insecure").
- Progress: a determinate bar with scanned/total and cancel.
- Export CSV is Admin-only.
- Empty state: "No scans yet. Start with the common ports preset."

### 5.7 Traffic Analyzer

- Top: capture controls (interface, BPF filter input with syntax help, max duration/packets, engine status) and Start/Stop.
- Live panel: virtualized packet table (number, time, source, destination, protocol, length, info), pause/resume stream, protocol filter, and a packet detail drawer.
- Right rail: protocol donut, top talkers, capture stats (packets, bytes, drops, duration).
- History: capture list with file size, packet count, status, and actions (view stats, download for Admin, delete).
- If TShark is unavailable: a capability notice with the install command and a "Use Scapy fallback" option if raw sockets are available.
- Packet payloads and downloads are Admin-only; Standard/Guest see metadata and stats with a "Payload hidden" note.

### 5.8 Security

- Top: severity summary tiles (critical, high, medium, low, info) and a "Run assessment" button (Admin).
- Main: findings list with severity, confidence (`Confirmed` vs `Potential`), category, device, port, first/last seen, status. Click opens a detail drawer with description, evidence, and recommendation.
- Right rail: findings by category, top affected devices, and a "What this means" explainer.
- Acknowledge/resolve actions are Admin-only.
- Empty state: "No findings. Run an assessment after discovery and a port scan."
- Unavailable firewall inspection is shown as a capability note, not a fabricated finding.

### 5.9 Topology

- Full-width React Flow canvas with a light dotted background, radial layout: self at center, gateway inner ring, devices outer ring.
- Node design: white rounded card, 8 px status dot, icon by type, label, mono IP. Gateway and self have distinct lavender/mint outlines.
- Edges: thin gray lines with labels ("default route", "same subnet"); no animated edges by default.
- Controls: zoom in/out, fit, refresh, filter (online only, type), export (Admin).
- Node click opens a details drawer (device summary + link to Discovery).
- Legend: node types and edge kinds.
- Empty state: "No topology yet. Run discovery to map observed devices."
- No invented links; if the gateway is unknown, show the self node with a "Gateway not identified" note.

### 5.10 Alerts

- Tabs: Open, Acknowledged, Resolved, All; severity filter; rule filter; date range.
- Rows: severity dot, title, rule, device, metric/threshold, triggered time, status, acknowledge/resolve actions (Admin).
- Right rail: alert rules panel (toggles, thresholds, cooldowns) for Admin; read-only for others.
- Bulk acknowledge is Admin-only and requires confirmation.
- Empty state: "No open alerts. Thresholds are evaluated during monitoring."
- Each alert links to the related device/session when available.

### 5.11 Reports

- Top: report type cards (Full network, Discovery, Performance, Diagnostics, Port scan, Traffic, Security, Alerts, Health) with a short description and estimated sections.
- Generation form: type, format (PDF/CSV/JSON/TXT), period, sections, title. "Generate report" is Admin-only; Standard/Guest see the form disabled with a note.
- Report list: title, type, format badge, period, size, generated by, status, actions (download, pin, delete).
- Generation progress uses the task progress component; the list refreshes on completion.
- Empty state: "No reports yet. Generate one after collecting some history."

### 5.12 History

- Filter bar: type, date range, device, severity, status, search.
- Unified table: type chip, title, subtitle, severity, status, time, device. Row click opens a detail drawer.
- Cursor pagination ("Load more") for high-volume types.
- Admin can delete eligible rows with confirmation; audit/users/settings/open findings are not deletable.
- Empty state: "No history matches these filters."

### 5.13 Settings

- Left section nav: Network, Ping, Monitoring, Alerts, Capture, Retention, Dependencies, Users, Audit, About.
- Content: forms with inline validation, "Save changes" black button, and a "Reset section" ghost button.
- Users: table with role, status, last login, actions (edit, reset password, deactivate, delete).
- Audit: read-only table with filters and CSV export (Admin).
- Dependencies: capability matrix with status, version, path, remedy, and "Re-probe".
- About: version, build, licenses, data directory (copy path), logs directory, "Open logs".
- Standard/Guest see only Network (read-only), Dependencies (read-only), and About.

---

## 6. State design

Every page and data component must implement:

| State | Design |
| --- | --- |
| Loading | Skeleton matching the final layout; no spinners for full pages. |
| Empty | Icon, one-sentence explanation, and a primary action if the role permits. |
| Error | Inline error with a stable message, request ID, and Retry. Full-page error only for shell failures. |
| Unavailable | Capability notice with reason and remedy; no disabled mystery buttons. |
| Permission denied | Hidden action in normal use; if reached directly, a read-only notice, not a crash. |
| Offline/backend down | Global banner "Backend unavailable" with Retry and "Open logs"; cached read-only data remains visible where possible. |
| Live disconnected | "Live updates paused" banner; charts stop appending; manual refresh available. |
| Partial data | Show available metrics; unavailable metrics are dashed/neutral, never zero. |

No fake data, placeholder charts, or invented counts in any state.

---

## 7. Accessibility

- WCAG 2.1 AA contrast for text and controls. Mint/warning/critical badges use deep text colors, not white on pastel.
- Visible focus ring: 2 px `#5148A8` with a 2 px offset. Never remove focus outlines.
- All interactive elements are keyboard reachable in a logical order.
- Tables use `<table>` semantics, `<th scope>`, and sortable headers with `aria-sort`.
- Charts have a text summary and an accessible data table fallback (toggle "View as table").
- Status is conveyed by text + icon + color, never color alone.
- Icon-only buttons have `aria-label` and a tooltip.
- Modals/drawers trap focus, restore focus on close, and close on Escape.
- Motion respects `prefers-reduced-motion`.
- Font sizes do not go below 11 px for metadata and 13 px for body.
- Form errors are announced with `aria-live` and linked to fields with `aria-describedby`.

---

## 8. Content and tone

- Concise, technical, and neutral. Prefer "RTT", "packet loss", "jitter", "CIDR", "ARP", "NDP".
- Do not anthropomorphize the network or use marketing language.
- Empty states explain what will appear and how to produce it.
- Error messages state what failed and what to do next; include a request ID for support.
- Security findings separate the observation from the recommendation and label confidence.
- Timestamps use the local timezone with a UTC tooltip; durations use `ms`, `s`, `min`.
- Numbers use tabular figures and fixed units (`18.4 ms`, `1.25 Mbps`, `0.0%`).

---

## 9. Anti-patterns

Do not:

- use purple-blue gradients, glassmorphism, neon glows, or large drop shadows;
- use oversized hero widgets, decorative illustrations, or stock photos;
- use rounded cards at 24 px+ for dense technical data;
- use fake network activity, placeholder metrics, or lorem ipsum;
- present a control as functional when the backend capability is unavailable;
- use color alone to communicate severity or status;
- use a global command palette or search that only filters a single page;
- add a settings toggle that is not persisted and enforced by the backend;
- use the reference's productivity concepts (courses, work-life balance, team meeting) literally; translate the composition, not the content.

---

## 10. Design acceptance checklist

- [ ] Sidebar, top bar, and content grid match the 240/64/28 px system.
- [ ] All 12 modules use the shared shell and component library.
- [ ] Poppins, Inter, and IBM Plex Mono are bundled locally; no font CDN requests.
- [ ] Material Symbols Rounded is the primary icon set; Lucide only supplements.
- [ ] Every page has loading, empty, error, and unavailable states.
- [ ] Every status uses text + icon + color.
- [ ] Charts use the defined palette and have table fallbacks.
- [ ] Admin-only actions are hidden for Standard/Guest and enforced by the API.
- [ ] The guest badge and read-only notice are visible.
- [ ] Keyboard navigation and focus rings work on every interactive element.
- [ ] No gradients, glassmorphism, fake data, or placeholder controls.
- [ ] Layout holds at 1100 × 720 and 1920 × 1080.
- [ ] Reduced-motion mode disables non-essential animation.
