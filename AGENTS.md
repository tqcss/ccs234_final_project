# OCULA — MASTER AGENTIC PROJECT SPECIFICATION

## 1. Project identity

Product name: Ocula

Product subtitle: Network Intelligence & Diagnostics Suite

Product category: Local-first desktop network monitoring and administration software.

Platforms: Windows and Linux.

Ocula is a fully local desktop application that provides network discovery, performance monitoring, diagnostics, packet analysis, security assessment, topology visualization, alerts, and technical reporting.

Build a complete, integrated networking utility suite suitable for an academic Computer Science networking project and a professional software portfolio.

Do not treat Ocula as a generic dashboard, CRUD application, or disconnected collection of utilities.

## 2. Mandatory technology stack

### Desktop

- Electrobun.
- Native desktop application lifecycle.
- Local FastAPI process supervision.
- Native desktop notifications.
- Windows and Linux packaging.

Use current official Electrobun documentation. Never assume Electron APIs are compatible with Electrobun.

### Frontend

- React.
- TypeScript.
- Vite.
- TailwindCSS.
- React Router.
- TanStack Query.
- Zustand where shared client state is necessary.
- Recharts.
- React Flow.
- Lucide React as a supplemental icon library.
- Google Fonts API for font and icon sourcing.

### Backend

- Python 3.12+.
- FastAPI.
- Uvicorn.
- Pydantic.
- SQLAlchemy 2.x.
- SQLite.
- Alembic.
- WebSockets.

### Networking

- Python socket programming.
- Scapy.
- TShark.
- psutil.
- ipaddress.
- dnspython.
- Native operating-system networking utilities.

TShark is the preferred packet capture engine. Scapy is the fallback where supported.

### Testing

- Pytest.
- HTTPX.
- Vitest.
- React Testing Library.
- Playwright.

## 3. Architecture

Ocula must run as an Electrobun desktop application.

Architecture:

Electrobun
├── React + TypeScript frontend
├── FastAPI backend subprocess
│ ├── Authentication and RBAC
│ ├── Networking services
│ ├── Monitoring engine
│ ├── Diagnostics engine
│ ├── Packet analysis
│ ├── Security assessment
│ ├── Reporting
│ └── SQLite database
└── Native desktop notifications

The backend must bind exclusively to 127.0.0.1.

Use REST APIs for standard operations and WebSockets for real-time monitoring.

Electrobun must manage backend startup, health verification, shutdown, restart handling, and process cleanup.

The application must not require cloud hosting, external authentication providers, or mandatory internet access.

Bundle frontend assets, fonts, icons, and required runtime resources locally.

Use an appropriate per-user operating-system application data directory for persistent storage.

## 4. Authentication and permissions

Implement two registered account roles:

- Admin.
- Standard.

Guest is a separate unauthenticated read-only access mode, not a registered database role.

### Admin

Full privileges:

- View all pages.
- Discover network devices.
- Execute diagnostics.
- Start/stop monitoring.
- Run port scans.
- Capture packets.
- Configure interfaces.
- Modify settings.
- Configure alerts.
- Manage users.
- Generate and export reports.
- Delete eligible historical records.
- View audit logs.

### Standard

Read-only privileges:

- View dashboard.
- View devices.
- View monitoring data.
- View diagnostics history.
- View topology.
- View alerts.
- View security findings.
- View existing reports.

### Guest

- Access directly from the login screen.
- No account creation required.
- Same viewing permissions as Standard.
- Cannot modify or execute application operations.

Enforce every permission in FastAPI, including WebSocket operations.

Implement:

- First-run Admin setup.
- Secure password hashing using Argon2id or equivalent.
- Session management.
- Session expiration.
- Logout.
- Login throttling.
- Admin-managed Standard accounts.
- Account activation/deactivation.
- Password reset.
- Audit logging.

Never ship default credentials.

## 5. Design direction

Use the supplied EcoLearn dashboard screenshot as the primary UI/UX reference.

Reinterpret its layout for a professional networking application.

### Visual identity: Minimal Editorial Network Observatory

The application must have a bright, clean, modern desktop interface with:

- Solid black sidebar.
- White main workspace.
- Soft lavender accents.
- Mint green status indicators.
- Subtle gray surfaces.
- Minimal shadows.
- Thin borders.
- Compact technical data visualizations.
- Asymmetric dashboard layouts.
- Carefully spaced typography.

### Color palette

- Main background: #FFFFFF
- Sidebar: #080808
- Primary text: #101010
- Secondary text: #777777
- Surface: #F7F7FA
- Border: #EAEAEA
- Lavender: #E5E3FF
- Lavender accent: #A8A3F0
- Lavender deep: #5148A8
- Mint: #B8F5CE
- Warning: #F5D9A8
- Critical: #F2B9B9

### Typography

- Poppins: headings and prominent interface labels.
- Inter: standard interface text.
- IBM Plex Mono: IP addresses, ports, timestamps, and technical measurements.

Source fonts and Material Symbols from Google Fonts during development, then bundle the assets locally. No runtime font CDN requests.

Use Google Material Symbols Rounded as the primary icon system. Lucide React may supplement missing icons.

### Layout

Create:

- Persistent left sidebar approximately 240px wide.
- Main content area.
- Compact top navigation.
- Contextual page controls.
- Asymmetric multi-column dashboard.
- Responsive desktop layouts.

Translate the reference screenshot's composition into networking concepts.

Examples:

- Event timeline → Network event timeline.
- Learning performance → Network performance.
- Courses → Network interfaces and monitored devices.
- Todo list → Network alerts and pending events.
- Work-life balance → Network health distribution.
- Projects/reports → Discovery sessions and generated reports.

Do not reproduce unrelated productivity functionality.

Avoid:

- Generic SaaS templates.
- Purple-blue gradients.
- Excessive glassmorphism.
- Excessively rounded cards.
- Oversized dashboard widgets.
- Unnecessary decorative illustrations.
- Fake network activity.
- Placeholder controls presented as functional.

The interface should feel designed specifically for Ocula.

## 6. Core modules

Implement all twelve modules:

### 01. Overview

- Connection status.
- Hostname.
- IPv4 and IPv6 addresses.
- Interface information.
- Subnet and gateway.
- DNS servers.
- Device count.
- Online/offline devices.
- Latency.
- Packet loss.
- Jitter.
- Upload/download throughput.
- Network health score.
- Live charts.
- Recent events.
- Recent alerts.

### 02. Discovery

- Interface detection.
- IPv4/IPv6 discovery.
- CIDR detection.
- ARP discovery.
- ICMP discovery.
- IPv6 Neighbor Discovery where supported.
- Custom IP ranges.
- Device inventory.
- Hostname resolution.
- MAC and OUI vendor identification.
- Device availability.
- First-seen and last-seen timestamps.
- Duplicate IP detection.
- CSV export.

### 03. Monitoring

- Continuous ping.
- RTT statistics.
- Packet loss.
- Jitter.
- Interface throughput.
- Network utilization.
- Device availability.
- Monitoring sessions.
- Historical charts.
- Configurable intervals.
- WebSocket updates.

### 04. Diagnostics

- Ping.
- Continuous ping.
- Traceroute.
- DNS lookup.
- Reverse DNS.
- ARP table.
- Neighbor table.
- Routing table.
- Interface configuration.
- TCP connectivity.
- UDP communication.
- MTU discovery.
- IPv4 subnet calculator.
- IPv6 subnet calculator.

### 05. Port Scanner

- TCP scanning.
- UDP scanning where supported.
- Common ports.
- Custom ranges.
- Timeouts.
- Concurrency limits.
- Service identification.
- Banner inspection.
- Scan history.
- Export.

### 06. Traffic Analyzer

- TShark integration.
- Scapy fallback.
- Interface selection.
- Capture start/stop.
- Packet metadata.
- IPv4/IPv6 parsing.
- Source/destination information.
- Ports.
- Protocol identification.
- Packet lengths.
- Filtering.
- Protocol distribution.
- TCP, UDP, DNS, ICMP and ARP analysis.
- Capture history.
- Exported capture files.

### 07. Security

- Exposed ports.
- Insecure services.
- Unexpected devices.
- Duplicate IP warnings.
- Firewall inspection where supported.
- Connectivity anomalies.
- Severity classifications.
- Recommendations.
- Security history.

Distinguish confirmed observations from potential risks.

### 08. Topology

- Discovered device visualization.
- Gateway identification.
- Device categories.
- Status indicators.
- Device details.
- Zoom and pan.
- Refresh.
- Export.

Do not invent physical network connections.

### 09. Alerts

- Host online/offline.
- High latency.
- High packet loss.
- High jitter.
- Newly discovered devices.
- Device disappearance.
- Unexpected exposed ports.
- Internet disconnection.
- Performance degradation.
- Configurable thresholds.
- Severity.
- Acknowledgment.
- Alert history.

### 10. Reports

Support:

- PDF.
- CSV.
- JSON.
- TXT.

Include network configuration, devices, diagnostics, performance, port scans, traffic summaries, security findings, alerts, health assessments, and recommendations.

Admin generates and exports. Standard and Guest view existing reports.

### 11. History

- Discovery sessions.
- Monitoring sessions.
- Ping results.
- Performance metrics.
- Diagnostics.
- Port scans.
- Packet capture metadata.
- Security findings.
- Alerts.
- Reports.
- Audit events.

Support date, device, type, and severity filters.

### 12. Settings

Admin-only modification of:

- Network interfaces.
- Default scan range.
- Ping configuration.
- Timeout settings.
- Monitoring intervals.
- Alert thresholds.
- Packet capture configuration.
- Dependency settings.
- Data retention.
- User accounts.
- Application configuration.

## 7. Network health assessment

Implement a transparent rule-based health assessment engine.

Evaluate:

- Latency.
- Packet loss.
- Jitter.
- Device availability.
- Connectivity stability.
- Security observations.

Display:

- Overall score.
- Individual metric scores.
- Health classification.
- Explanation.
- Recommendations.

Document scoring formulas and thresholds.

Do not penalize unavailable measurements as failed measurements.

## 8. Database and persistence

Use normalized SQLAlchemy models and Alembic migrations.

Create tables for:

- Users.
- Authentication sessions.
- Devices.
- Network interfaces.
- Discovery sessions.
- Ping results.
- Monitoring sessions.
- Performance metrics.
- Port scan results.
- Diagnostic results.
- Packet capture metadata.
- Alerts.
- Security findings.
- Reports.
- Audit logs.
- Application settings.

Use foreign keys, indexes, transaction handling, and appropriate SQLite configuration.

Keep large packet captures outside the database.

### Retention

Default historical retention: 90 days.

Automatically remove eligible expired operational records.

Preserve user accounts and essential configuration.

Log cleanup activity and maintain referential integrity.

## 9. Backend engineering

- Modular services.
- Separate API routes, schemas, repositories, and business logic.
- Pydantic validation.
- Background processing.
- Task IDs.
- Progress reporting.
- Cancellation where supported.
- Timeouts.
- Concurrency limits.
- WebSocket monitoring.
- Centralized errors.
- Structured logging.

Never block the FastAPI event loop with expensive synchronous networking operations.

## 10. Security

- Localhost-only binding.
- Backend-enforced RBAC.
- Secure session handling.
- Password hashing.
- Login throttling.
- WebSocket authorization.
- IPC validation.
- Local API protection.
- Input validation.
- Safe subprocess execution.
- No shell interpolation.
- Filesystem path validation.
- Capture restrictions.
- Authorized scan targets.
- No exploitation functionality.
- Minimal sensitive payload collection.

Use platform-specific networking adapters to manage Windows and Linux differences.

## 11. Cross-platform compatibility

Support Windows and Linux.

Detect:

- Interface availability.
- Privilege requirements.
- TShark installation.
- Scapy capabilities.
- ICMP support.
- ARP/Neighbor Discovery support.
- Routing utilities.
- Firewall inspection support.
- Desktop notification capabilities.

Provide meaningful unavailable-feature states without crashing unrelated modules.

## 12. Testing

Backend:

- Pytest.
- HTTPX.
- Authentication tests.
- Authorization tests.
- Networking tests.
- Database tests.
- API integration tests.

Frontend:

- Vitest.
- React Testing Library.
- Permission visibility tests.

End-to-end:

- Playwright.
- Electrobun runtime tests.
- Application lifecycle tests.
- Desktop notification tests.

Test Admin, Standard, and Guest independently.

Test direct API requests to ensure read-only roles cannot bypass UI restrictions.

Use controlled networks and known test conditions.

## 13. Delivery requirements

Produce:

- Complete source code.
- Windows desktop build.
- Linux desktop build.
- Installation documentation.
- README.
- Architecture diagram.
- Database ERD.
- API documentation.
- Permission matrix.
- Networking documentation.
- Testing documentation.
- Troubleshooting guide.
- CCS234 technical report materials.
- Presentation outline.
- Demonstration script.

## 14. Definition of done

Ocula is complete only when:

- It launches through Electrobun.
- Both Windows and Linux builds are verified.
- The React frontend is bundled locally.
- FastAPI is supervised by Electrobun.
- The backend binds exclusively to localhost.
- The application works offline.
- Admin, Standard, and Guest access work correctly.
- RBAC is enforced by the backend.
- All twelve modules are implemented.
- Actual networking operations work.
- IPv4 and IPv6 are supported where applicable.
- Packet capture works through TShark or supported Scapy fallback.
- Monitoring is persistent.
- Retention works.
- Reports contain actual data.
- Desktop notifications work.
- Tests pass.
- Documentation is complete.

## 15. Agent operating procedure

Development must follow sequential implementation batches.

Before each batch:

1. Read this master specification.
2. Read PROJECT_STATUS.md.
3. Inspect the existing implementation.
4. Identify dependencies.
5. Produce an implementation plan.

After each batch:

1. Run relevant tests.
2. Verify frontend builds.
3. Verify backend startup.
4. Verify integrations.
5. Update PROJECT_STATUS.md.
6. Record limitations.
7. Record completed functionality.
8. Commit changes in a separate branch from main.

Never rewrite working architecture unnecessarily.

Never replace functional operations with mock implementations.

Never claim unverified functionality as complete.

The supplied reference screenshot is the authoritative visual reference for the entire application.

The objective is a cohesive, professional, fully functional desktop networking suite called Ocula.
