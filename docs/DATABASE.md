# Ocula — Database Architecture

> **Status:** Batch 0 — schema design.
> **Engine:** SQLite 3.40+ (bundled with the packaged Python runtime).
> **ORM:** SQLAlchemy 2.x. **Migrations:** Alembic.
> **Database file:** `Utils.paths.userData/ocula.db` (per-user application data directory).
> **Last updated:** 2026-11-29

---

## 1. Conventions

| Concern | Convention |
| --- | --- |
| Primary keys | `INTEGER PRIMARY KEY` (SQLite rowid), exposed as JSON numbers. |
| Foreign keys | `*_id` columns; `ON DELETE CASCADE` for owned operational children, `ON DELETE SET NULL` for historical references. |
| Timestamps | `DATETIME` stored as UTC ISO-8601 text (`YYYY-MM-DDTHH:MM:SS.sssZ`). All application writes use a single UTC helper. |
| Booleans | `INTEGER` 0/1 with SQLAlchemy `Boolean`. |
| Enumerations | `TEXT` with `CHECK` constraints (role, status, severity, confidence, protocol, format). |
| JSON | `TEXT` via SQLAlchemy `JSON`; used for flexible evidence, parameters, and metadata, never for fields that need filtering. |
| Naming | `snake_case`; tables plural; indexes `ix_<table>_<columns>`; unique indexes `uq_<table>_<columns>`. |
| Money | Not applicable. |
| Soft delete | Not used for operational history. Devices may be archived; reports may be pinned. |
| Character set | UTF-8. |

### SQLite PRAGMAs (every connection)

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA temp_store = MEMORY;
PRAGMA mmap_size = 268435456;
PRAGMA cache_size = -32000; -- ~32 MB
```

`journal_mode=WAL` is persistent; the others are applied on connect. The engine uses `check_same_thread=False`, `pool_size=5`, `max_overflow=5`, `pool_pre_ping=True`, and a 5-second connect timeout.

---

## 2. Entity-relationship diagram

Key columns are shown; the full dictionary follows in §3.

```mermaid
erDiagram
    USERS ||--o{ AUTH_SESSIONS : owns
    USERS ||--o{ LOGIN_ATTEMPTS : attempts
    USERS ||--o{ DISCOVERY_SESSIONS : starts
    USERS ||--o{ MONITORING_SESSIONS : starts
    USERS ||--o{ DIAGNOSTIC_RESULTS : runs
    USERS ||--o{ PORT_SCANS : runs
    USERS ||--o{ PACKET_CAPTURES : runs
    USERS ||--o{ REPORTS : generates
    USERS ||--o{ AUDIT_LOGS : performs
    USERS ||--o{ ALERTS : acknowledges
    USERS ||--o{ ALERT_RULES : updates
    USERS ||--o{ APP_SETTINGS : updates

    NETWORK_INTERFACES ||--o{ DEVICE_ADDRESSES : observed_on
    NETWORK_INTERFACES ||--o{ DISCOVERY_SESSIONS : scans
    NETWORK_INTERFACES ||--o{ MONITORING_SESSIONS : monitors
    NETWORK_INTERFACES ||--o{ INTERFACE_METRICS : measures
    NETWORK_INTERFACES ||--o{ PACKET_CAPTURES : captures
    NETWORK_INTERFACES ||--o{ ALERTS : affects

    DEVICES ||--o{ DEVICE_ADDRESSES : has
    DEVICES ||--o{ DISCOVERY_SESSION_DEVICES : found_in
    DEVICES ||--o{ PING_RESULTS : measured
    DEVICES ||--o{ PERFORMANCE_METRICS : measured
    DEVICES ||--o{ ALERTS : triggers
    DEVICES ||--o{ SECURITY_FINDINGS : affected_by
    DEVICES ||--o{ NETWORK_EVENTS : relates_to

    DISCOVERY_SESSIONS ||--o{ DISCOVERY_SESSION_DEVICES : includes
    MONITORING_SESSIONS ||--o{ PING_RESULTS : produces
    MONITORING_SESSIONS ||--o{ PERFORMANCE_METRICS : produces
    PORT_SCANS ||--o{ PORT_SCAN_RESULTS : returns
    PACKET_CAPTURES ||--o{ CAPTURE_PROTOCOL_STATS : summarizes
    ALERTS ||--o{ NOTIFICATION_LOG : notifies

    USERS {
        integer id PK
        text username UK
        text password_hash
        text role
        boolean is_active
        datetime created_at
    }
    AUTH_SESSIONS {
        integer id PK
        integer user_id FK
        text role
        text token_hash UK
        datetime expires_at
        datetime revoked_at
    }
    LOGIN_ATTEMPTS {
        integer id PK
        text username
        text ip_address
        boolean success
        datetime attempted_at
    }
    NETWORK_INTERFACES {
        integer id PK
        text name UK
        text mac_address
        text ipv4_address
        text ipv6_address
        text gateway_v4
        text gateway_v6
        boolean is_default
    }
    DEVICES {
        integer id PK
        text mac_address UK
        text hostname
        text vendor
        text device_type
        boolean is_online
        boolean is_gateway
        boolean is_self
        datetime first_seen_at
        datetime last_seen_at
    }
    DEVICE_ADDRESSES {
        integer id PK
        integer device_id FK
        integer interface_id FK
        text ip_address
        integer ip_version
        text scope
        boolean is_current
        boolean is_primary
    }
    DISCOVERY_SESSIONS {
        integer id PK
        integer interface_id FK
        text cidr
        text status
        integer hosts_total
        integer devices_found
        datetime started_at
    }
    DISCOVERY_SESSION_DEVICES {
        integer id PK
        integer session_id FK
        integer device_id FK
        text ip_address
        boolean is_new
    }
    MONITORING_SESSIONS {
        integer id PK
        text name
        text target
        integer device_id FK
        integer interface_id FK
        integer interval_seconds
        text status
    }
    PING_RESULTS {
        integer id PK
        integer monitoring_session_id FK
        integer device_id FK
        text target
        boolean success
        real rtt_ms
        datetime sent_at
    }
    PERFORMANCE_METRICS {
        integer id PK
        integer monitoring_session_id FK
        integer device_id FK
        datetime recorded_at
        real rtt_avg_ms
        real packet_loss_pct
        real jitter_ms
    }
    INTERFACE_METRICS {
        integer id PK
        integer interface_id FK
        datetime recorded_at
        real upload_bps
        real download_bps
        real utilization_pct
    }
    DIAGNOSTIC_RESULTS {
        integer id PK
        text kind
        text target
        text status
        json result
        integer created_by FK
        datetime created_at
    }
    PORT_SCANS {
        integer id PK
        text target
        text scan_type
        text status
        integer open_count
        integer created_by FK
        datetime created_at
    }
    PORT_SCAN_RESULTS {
        integer id PK
        integer scan_id FK
        integer port
        text protocol
        text state
        text service
    }
    PACKET_CAPTURES {
        integer id PK
        integer interface_id FK
        text engine
        text file_path
        text status
        integer packet_count
        integer created_by FK
        datetime started_at
    }
    CAPTURE_PROTOCOL_STATS {
        integer id PK
        integer capture_id FK
        text protocol
        integer packet_count
        integer byte_count
    }
    SECURITY_FINDINGS {
        integer id PK
        text category
        text severity
        text confidence
        integer device_id FK
        text status
        datetime first_seen_at
        datetime last_seen_at
    }
    ALERTS {
        integer id PK
        text rule_key
        text severity
        integer device_id FK
        text status
        text dedup_key
        datetime triggered_at
    }
    ALERT_RULES {
        integer id PK
        text key UK
        boolean enabled
        text severity
        json threshold
        integer cooldown_seconds
    }
    NOTIFICATION_LOG {
        integer id PK
        integer alert_id FK
        text channel
        boolean success
        datetime sent_at
    }
    NETWORK_EVENTS {
        integer id PK
        text event_type
        text severity
        integer device_id FK
        datetime occurred_at
    }
    REPORTS {
        integer id PK
        text title
        text report_type
        text format
        text status
        text file_path
        boolean is_pinned
        integer generated_by FK
        datetime generated_at
    }
    AUDIT_LOGS {
        integer id PK
        integer user_id FK
        text username_snapshot
        text action
        text outcome
        datetime created_at
    }
    APP_SETTINGS {
        text key PK
        json value
        integer updated_by FK
        datetime updated_at
    }
```

> `ALERT_RULES` → `ALERTS` is a logical relationship through `rule_key` (a string), not a hard foreign key. This preserves alert history if a rule is renamed or removed.

---

## 3. Table dictionary

### 3.1 Identity and access

#### `users`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `username` | TEXT | no | | Stored lowercase; `UNIQUE`. 3–32 chars, `[a-z0-9._-]`. |
| `display_name` | TEXT | no | | 1–64 chars. |
| `password_hash` | TEXT | no | | Argon2id encoded hash (algorithm, params, salt, hash). |
| `role` | TEXT | no | `'standard'` | `CHECK (role IN ('admin','standard'))`. Guest is not a user. |
| `is_active` | BOOLEAN | no | `1` | Deactivated users cannot log in; sessions are revoked. |
| `must_change_password` | BOOLEAN | no | `0` | Set after an admin reset. |
| `failed_login_count` | INTEGER | no | `0` | Consecutive failures; reset on success. |
| `locked_until` | DATETIME | yes | `NULL` | Login throttle lockout. |
| `last_login_at` | DATETIME | yes | `NULL` | |
| `password_changed_at` | DATETIME | no | now | |
| `created_at` | DATETIME | no | now | |
| `updated_at` | DATETIME | no | now | |

Indexes: `uq_users_username` (unique), `ix_users_role`, `ix_users_is_active`.

#### `auth_sessions`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `user_id` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE CASCADE`. `NULL` for guest sessions. |
| `role` | TEXT | no | | `CHECK (role IN ('admin','standard','guest'))`. Snapshot at creation. |
| `token_hash` | TEXT | no | | SHA-256 of the 256-bit token; `UNIQUE`. |
| `is_guest` | BOOLEAN | no | `0` | |
| `created_at` | DATETIME | no | now | |
| `last_seen_at` | DATETIME | no | now | Updated at most once per 60 s to limit writes. |
| `expires_at` | DATETIME | no | | Absolute expiry (8 h user, 2 h guest). |
| `revoked_at` | DATETIME | yes | `NULL` | Logout, password change, deactivation, admin revoke. |
| `created_by_ip` | TEXT | yes | `NULL` | Loopback address. |
| `user_agent` | TEXT | yes | `NULL` | Webview identifier; truncated to 255 chars. |

Indexes: `uq_auth_sessions_token_hash`, `ix_auth_sessions_user_id`, `ix_auth_sessions_expires_at`, `ix_auth_sessions_revoked_at`.

#### `login_attempts`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `username` | TEXT | no | | Attempted username (lowercase), even if unknown. |
| `ip_address` | TEXT | no | | Loopback. |
| `success` | BOOLEAN | no | `0` | |
| `user_agent` | TEXT | yes | `NULL` | |
| `attempted_at` | DATETIME | no | now | |

Indexes: `ix_login_attempts_username_attempted_at`, `ix_login_attempts_ip_attempted_at`.

### 3.2 Network inventory

#### `network_interfaces`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `name` | TEXT | no | | OS interface name (`eth0`, `Wi-Fi`); `UNIQUE`. |
| `display_name` | TEXT | yes | `NULL` | Admin-editable label. |
| `mac_address` | TEXT | yes | `NULL` | Normalized lowercase colon form. |
| `is_up` | BOOLEAN | no | `0` | |
| `is_loopback` | BOOLEAN | no | `0` | |
| `is_default` | BOOLEAN | no | `0` | Only one default; enforced in the service layer. |
| `mtu` | INTEGER | yes | `NULL` | |
| `speed_mbps` | INTEGER | yes | `NULL` | |
| `ipv4_address` | TEXT | yes | `NULL` | Primary IPv4. |
| `ipv4_prefix` | INTEGER | yes | `NULL` | 0–32. |
| `ipv6_address` | TEXT | yes | `NULL` | Primary IPv6 (may be link-local). |
| `ipv6_prefix` | INTEGER | yes | `NULL` | 0–128. |
| `gateway_v4` | TEXT | yes | `NULL` | |
| `gateway_v6` | TEXT | yes | `NULL` | |
| `dns_servers` | JSON | yes | `[]` | Ordered list of resolver addresses. |
| `last_seen_at` | DATETIME | no | now | |
| `created_at` | DATETIME | no | now | |
| `updated_at` | DATETIME | no | now | |

Indexes: `uq_network_interfaces_name`, `ix_network_interfaces_is_default`.

#### `devices`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `mac_address` | TEXT | yes | `NULL` | Normalized; `UNIQUE` when present. A privacy MAC change creates a new device (and a `new_device` event). |
| `hostname` | TEXT | yes | `NULL` | Resolved name, max 255 chars. |
| `vendor` | TEXT | yes | `NULL` | Offline OUI lookup. |
| `device_type` | TEXT | no | `'unknown'` | `router`, `server`, `workstation`, `mobile`, `iot`, `printer`, `unknown`. Heuristic. |
| `type_confidence` | TEXT | no | `'unknown'` | `confirmed`, `likely`, `unknown`. |
| `is_online` | BOOLEAN | no | `0` | Updated by discovery/monitoring. |
| `is_gateway` | BOOLEAN | no | `0` | Matches a default gateway address. |
| `is_self` | BOOLEAN | no | `0` | The host running Ocula. |
| `is_archived` | BOOLEAN | no | `0` | Hidden from default inventory; history preserved. |
| `notes` | TEXT | yes | `NULL` | Admin-editable, max 2000 chars. |
| `first_seen_at` | DATETIME | no | now | |
| `last_seen_at` | DATETIME | no | now | |
| `created_at` | DATETIME | no | now | |
| `updated_at` | DATETIME | no | now | |

Indexes: `uq_devices_mac_address`, `ix_devices_last_seen_at`, `ix_devices_is_online`, `ix_devices_vendor`, `ix_devices_device_type`, `ix_devices_is_gateway`.

#### `device_addresses`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `device_id` | INTEGER | no | | FK → `devices.id` `ON DELETE CASCADE`. |
| `interface_id` | INTEGER | yes | `NULL` | FK → `network_interfaces.id` `ON DELETE SET NULL`. |
| `ip_address` | TEXT | no | | Canonical compressed form. |
| `ip_version` | INTEGER | no | | `4` or `6`. |
| `scope` | TEXT | yes | `NULL` | IPv6 zone/scope (`eth0`, `%3`) when link-local. |
| `source` | TEXT | no | | `arp`, `ndp`, `icmp`, `neighbor_table`, `manual`. |
| `is_current` | BOOLEAN | no | `1` | `0` when the address is no longer observed. |
| `is_primary` | BOOLEAN | no | `0` | One primary per device; service-enforced. |
| `first_seen_at` | DATETIME | no | now | |
| `last_seen_at` | DATETIME | no | now | |

Indexes: `uq_device_addresses_device_ip` (unique on `device_id, ip_address`), `ix_device_addresses_ip`, `ix_device_addresses_interface_current`, `ix_device_addresses_is_primary`.

**Duplicate IP detection:** a duplicate exists when more than one `device_id` has `is_current = 1` for the same `ip_address` (and matching `scope` for IPv6). The query is exposed at `GET /devices/duplicates` and drives a `duplicate_ip` security finding.

### 3.3 Discovery

#### `discovery_sessions`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `interface_id` | INTEGER | yes | `NULL` | FK → `network_interfaces.id` `ON DELETE SET NULL`. |
| `cidr` | TEXT | no | | Validated CIDR. IPv4 cap `/16` (65,536 hosts); IPv6 cap `/112` (65,536 addresses). |
| `methods` | JSON | no | `[]` | Subset of `arp`, `icmp`, `ndp`, `neighbor_table`. |
| `status` | TEXT | no | `'queued'` | `queued`, `running`, `completed`, `failed`, `cancelled`. |
| `hosts_total` | INTEGER | no | `0` | |
| `hosts_scanned` | INTEGER | no | `0` | |
| `devices_found` | INTEGER | no | `0` | |
| `progress` | INTEGER | no | `0` | 0–100. |
| `error` | TEXT | yes | `NULL` | Sanitized message. |
| `started_at` | DATETIME | yes | `NULL` | |
| `finished_at` | DATETIME | yes | `NULL` | |
| `created_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_discovery_sessions_created_at`, `ix_discovery_sessions_status`, `ix_discovery_sessions_interface_id`.

#### `discovery_session_devices`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `session_id` | INTEGER | no | | FK → `discovery_sessions.id` `ON DELETE CASCADE`. |
| `device_id` | INTEGER | no | | FK → `devices.id` `ON DELETE CASCADE`. |
| `ip_address` | TEXT | no | | Address observed in this session. |
| `response_ms` | REAL | yes | `NULL` | ICMP/ARP response time when available. |
| `is_new` | BOOLEAN | no | `0` | First time this device was seen. |
| `discovered_at` | DATETIME | no | now | |

Indexes: `uq_discovery_session_devices` (unique on `session_id, device_id, ip_address`), `ix_discovery_session_devices_device_id`.

### 3.4 Monitoring

#### `monitoring_sessions`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `name` | TEXT | no | | Auto-generated or admin-provided, max 120 chars. |
| `target` | TEXT | no | | IP or hostname as entered. |
| `device_id` | INTEGER | yes | `NULL` | FK → `devices.id` `ON DELETE SET NULL`. |
| `interface_id` | INTEGER | yes | `NULL` | FK → `network_interfaces.id` `ON DELETE SET NULL`. |
| `interval_seconds` | INTEGER | no | `5` | `CHECK (interval_seconds BETWEEN 1 AND 300)`. |
| `status` | TEXT | no | `'running'` | `running`, `paused`, `stopped`, `interrupted`, `failed`. |
| `started_at` | DATETIME | no | now | |
| `stopped_at` | DATETIME | yes | `NULL` | |
| `last_sample_at` | DATETIME | yes | `NULL` | |
| `config` | JSON | no | `{}` | Ping timeout, packet size, alert thresholds snapshot. |
| `created_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `created_at` | DATETIME | no | now | |
| `updated_at` | DATETIME | no | now | |

Indexes: `ix_monitoring_sessions_status`, `ix_monitoring_sessions_created_at`, `ix_monitoring_sessions_device_id`.

**Restart policy:** on startup, any `running` session becomes `interrupted`. It is not auto-resumed; the UI offers Resume, which creates a new session row (preserving the old one) or flips the same row back to `running` with a new `started_at`. Decision: create a new session to keep history unambiguous.

#### `ping_results`

Used for one-shot and continuous diagnostics. **Monitoring ticks are aggregated into `performance_metrics` and are not written here per tick.**

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `monitoring_session_id` | INTEGER | yes | `NULL` | FK → `monitoring_sessions.id` `ON DELETE CASCADE`. |
| `device_id` | INTEGER | yes | `NULL` | FK → `devices.id` `ON DELETE SET NULL`. |
| `target` | TEXT | no | | |
| `sequence` | INTEGER | no | | 0-based. |
| `success` | BOOLEAN | no | `0` | |
| `rtt_ms` | REAL | yes | `NULL` | `NULL` on failure. |
| `error` | TEXT | yes | `NULL` | `timeout`, `unreachable`, `permission_denied`, etc. |
| `sent_at` | DATETIME | no | now | |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_ping_results_session_sent`, `ix_ping_results_target_sent`, `ix_ping_results_device_id`.

#### `performance_metrics`

10-second aggregation windows (configurable 5–60 s). This is the primary monitoring history table.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `monitoring_session_id` | INTEGER | no | | FK → `monitoring_sessions.id` `ON DELETE CASCADE`. |
| `device_id` | INTEGER | yes | `NULL` | FK → `devices.id` `ON DELETE SET NULL`. |
| `recorded_at` | DATETIME | no | | Window end. |
| `window_seconds` | INTEGER | no | `10` | |
| `rtt_avg_ms` | REAL | yes | `NULL` | `NULL` when no successful probes. |
| `rtt_min_ms` | REAL | yes | `NULL` | |
| `rtt_max_ms` | REAL | yes | `NULL` | |
| `rtt_stddev_ms` | REAL | yes | `NULL` | |
| `jitter_ms` | REAL | yes | `NULL` | Mean absolute difference between consecutive RTTs. |
| `packet_loss_pct` | REAL | yes | `NULL` | `100 * (sent - received) / sent`; `NULL` if no probes. |
| `sent` | INTEGER | no | `0` | |
| `received` | INTEGER | no | `0` | |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_performance_metrics_session_recorded`, `ix_performance_metrics_recorded_at`, `ix_performance_metrics_device_id`.

#### `interface_metrics`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `interface_id` | INTEGER | no | | FK → `network_interfaces.id` `ON DELETE CASCADE`. |
| `recorded_at` | DATETIME | no | | |
| `bytes_sent` | INTEGER | no | `0` | Cumulative counter at sample time. |
| `bytes_recv` | INTEGER | no | `0` | Cumulative counter at sample time. |
| `upload_bps` | REAL | yes | `NULL` | Derived delta / elapsed. |
| `download_bps` | REAL | yes | `NULL` | |
| `utilization_pct` | REAL | yes | `NULL` | Against link speed when known. |
| `errors_in` | INTEGER | no | `0` | |
| `errors_out` | INTEGER | no | `0` | |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_interface_metrics_interface_recorded`, `ix_interface_metrics_recorded_at`.

### 3.5 Diagnostics and scanning

#### `diagnostic_results`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `kind` | TEXT | no | | `ping`, `continuous_ping`, `traceroute`, `dns_lookup`, `reverse_dns`, `arp_table`, `neighbor_table`, `routing_table`, `interface_config`, `tcp_connect`, `udp_probe`, `mtu_discovery`, `subnet_v4`, `subnet_v6`. |
| `target` | TEXT | yes | `NULL` | Empty for table/calculator tools. |
| `parameters` | JSON | no | `{}` | Validated request parameters. |
| `status` | TEXT | no | `'running'` | `running`, `succeeded`, `failed`, `cancelled`, `timed_out`. |
| `result` | JSON | yes | `NULL` | Structured output; bounded to 1 MB. |
| `summary` | TEXT | yes | `NULL` | Human-readable one-line result. |
| `error` | TEXT | yes | `NULL` | Sanitized. |
| `started_at` | DATETIME | no | now | |
| `finished_at` | DATETIME | yes | `NULL` | |
| `duration_ms` | INTEGER | yes | `NULL` | |
| `created_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_diagnostic_results_kind_created`, `ix_diagnostic_results_created_at`, `ix_diagnostic_results_status`.

#### `port_scans`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `target` | TEXT | no | | Single IP or hostname; CIDR not allowed in v1. |
| `resolved_ip` | TEXT | yes | `NULL` | |
| `scan_type` | TEXT | no | | `tcp` or `udp`. |
| `port_spec` | TEXT | no | | Normalized (`22,80,443,8000-8100`). |
| `timeout_ms` | INTEGER | no | `1000` | 100–10,000. |
| `concurrency` | INTEGER | no | `100` | 1–500. |
| `status` | TEXT | no | `'queued'` | `queued`, `running`, `completed`, `failed`, `cancelled`. |
| `started_at` | DATETIME | yes | `NULL` | |
| `finished_at` | DATETIME | yes | `NULL` | |
| `ports_scanned` | INTEGER | no | `0` | |
| `open_count` | INTEGER | no | `0` | |
| `error` | TEXT | yes | `NULL` | |
| `created_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_port_scans_created_at`, `ix_port_scans_status`, `ix_port_scans_target`.

#### `port_scan_results`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `scan_id` | INTEGER | no | | FK → `port_scans.id` `ON DELETE CASCADE`. |
| `port` | INTEGER | no | | 1–65535. |
| `protocol` | TEXT | no | | `tcp` or `udp`. |
| `state` | TEXT | no | | `open`, `closed`, `filtered`, `open\|filtered`. |
| `service` | TEXT | yes | `NULL` | IANA name or banner-derived. |
| `banner` | TEXT | yes | `NULL` | Truncated to 512 chars; sanitized. |
| `response_ms` | REAL | yes | `NULL` | |
| `created_at` | DATETIME | no | now | |

Indexes: `uq_port_scan_results_scan_port` (unique on `scan_id, port, protocol`), `ix_port_scan_results_scan_state`.

### 3.6 Packet capture

#### `packet_captures`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `interface_id` | INTEGER | yes | `NULL` | FK → `network_interfaces.id` `ON DELETE SET NULL`. |
| `engine` | TEXT | no | | `tshark` or `scapy`. |
| `file_name` | TEXT | no | | Server-generated, e.g. `capture-20261129-143000.pcapng`. |
| `file_path` | TEXT | no | | Absolute path under `userData/captures`; never exposed raw. |
| `file_format` | TEXT | no | `'pcapng'` | `pcapng` or `pcap`. |
| `filter` | TEXT | yes | `NULL` | Validated BPF expression. |
| `status` | TEXT | no | `'running'` | `running`, `completed`, `failed`, `cancelled`. |
| `started_at` | DATETIME | no | now | |
| `finished_at` | DATETIME | yes | `NULL` | |
| `packet_count` | INTEGER | no | `0` | |
| `byte_count` | INTEGER | no | `0` | |
| `dropped_count` | INTEGER | no | `0` | Engine-reported drops. |
| `duration_ms` | INTEGER | yes | `NULL` | |
| `max_packets` | INTEGER | no | `100000` | Hard cap enforced by the service. |
| `max_duration_s` | INTEGER | no | `600` | Hard cap 3600. |
| `error` | TEXT | yes | `NULL` | |
| `created_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_packet_captures_created_at`, `ix_packet_captures_status`, `ix_packet_captures_interface_id`.

**Per-packet rows are deliberately not stored.** The pcapng file is the record of truth; live metadata is streamed, and historical packet inspection reads a bounded page from the file through the capture adapter. This keeps the database small and avoids write amplification during capture.

#### `capture_protocol_stats`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `capture_id` | INTEGER | no | | FK → `packet_captures.id` `ON DELETE CASCADE`. |
| `protocol` | TEXT | no | | `TCP`, `UDP`, `DNS`, `ICMP`, `ARP`, `IPv6`, `other`. |
| `packet_count` | INTEGER | no | `0` | |
| `byte_count` | INTEGER | no | `0` | |

Indexes: `uq_capture_protocol_stats` (unique on `capture_id, protocol`).

### 3.7 Security, alerts, and events

#### `security_findings`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `category` | TEXT | no | | `exposed_port`, `insecure_service`, `unexpected_device`, `duplicate_ip`, `firewall`, `connectivity_anomaly`. |
| `severity` | TEXT | no | | `info`, `low`, `medium`, `high`, `critical`. |
| `confidence` | TEXT | no | | `confirmed` or `potential`. |
| `title` | TEXT | no | | Max 160 chars. |
| `description` | TEXT | no | | Factual observation, max 2000 chars. |
| `recommendation` | TEXT | no | | Actionable, non-exploit guidance. |
| `device_id` | INTEGER | yes | `NULL` | FK → `devices.id` `ON DELETE SET NULL`. |
| `port` | INTEGER | yes | `NULL` | |
| `protocol` | TEXT | yes | `NULL` | `tcp` or `udp`. |
| `evidence` | JSON | no | `{}` | Source scan id, banner excerpt, metric window, etc. |
| `status` | TEXT | no | `'open'` | `open`, `acknowledged`, `resolved`. |
| `first_seen_at` | DATETIME | no | now | |
| `last_seen_at` | DATETIME | no | now | |
| `resolved_at` | DATETIME | yes | `NULL` | |
| `created_at` | DATETIME | no | now | |
| `updated_at` | DATETIME | no | now | |

Indexes: `ix_security_findings_severity_status`, `ix_security_findings_device_id`, `ix_security_findings_category`, `ix_security_findings_last_seen_at`.

#### `alerts`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `rule_key` | TEXT | no | | `host_offline`, `high_latency`, etc. |
| `severity` | TEXT | no | | `info`, `warning`, `critical`. |
| `title` | TEXT | no | | |
| `message` | TEXT | no | | |
| `device_id` | INTEGER | yes | `NULL` | FK → `devices.id` `ON DELETE SET NULL`. |
| `interface_id` | INTEGER | yes | `NULL` | FK → `network_interfaces.id` `ON DELETE SET NULL`. |
| `metric_value` | REAL | yes | `NULL` | |
| `threshold_value` | REAL | yes | `NULL` | |
| `status` | TEXT | no | `'open'` | `open`, `acknowledged`, `resolved`. |
| `dedup_key` | TEXT | no | | `rule:device_id:metric`; indexed. |
| `metadata` | JSON | no | `{}` | Context (target, window, source). |
| `triggered_at` | DATETIME | no | now | |
| `acknowledged_at` | DATETIME | yes | `NULL` | |
| `acknowledged_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `resolved_at` | DATETIME | yes | `NULL` | |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_alerts_status_triggered`, `ix_alerts_dedup_triggered`, `ix_alerts_device_id`, `ix_alerts_severity`.

#### `alert_rules`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `key` | TEXT | no | | `UNIQUE`; matches `alerts.rule_key`. |
| `enabled` | BOOLEAN | no | `1` | |
| `severity` | TEXT | no | | `info`, `warning`, `critical`. |
| `threshold` | JSON | no | `{}` | Rule-specific thresholds (ms, %, count). |
| `cooldown_seconds` | INTEGER | no | `900` | 60–86,400. |
| `updated_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `created_at` | DATETIME | no | now | |
| `updated_at` | DATETIME | no | now | |

Seeded rules: `host_offline`, `host_online`, `high_latency`, `high_packet_loss`, `high_jitter`, `new_device`, `device_disappeared`, `unexpected_port`, `internet_down`, `performance_degradation`.

#### `notification_log`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `alert_id` | INTEGER | no | | FK → `alerts.id` `ON DELETE CASCADE`. |
| `channel` | TEXT | no | `'desktop'` | |
| `dedup_key` | TEXT | no | | |
| `sent_at` | DATETIME | no | now | |
| `success` | BOOLEAN | no | `0` | |
| `error` | TEXT | yes | `NULL` | |

Indexes: `ix_notification_log_alert_id`, `ix_notification_log_sent_at`.

#### `network_events`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `event_type` | TEXT | no | | `device_online`, `device_offline`, `device_new`, `device_disappeared`, `discovery_completed`, `monitoring_started`, `monitoring_stopped`, `capture_started`, `capture_completed`, `security_finding`, `report_generated`, `settings_changed`. |
| `severity` | TEXT | no | `'info'` | `info`, `warning`, `critical`. |
| `title` | TEXT | no | | |
| `message` | TEXT | yes | `NULL` | |
| `device_id` | INTEGER | yes | `NULL` | FK → `devices.id` `ON DELETE SET NULL`. |
| `metadata` | JSON | no | `{}` | |
| `occurred_at` | DATETIME | no | now | |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_network_events_occurred_at`, `ix_network_events_event_type`, `ix_network_events_device_id`.

This table powers the Overview event timeline and the History "events" category. It is distinct from alerts: events are neutral facts; alerts are threshold breaches requiring attention.

### 3.8 Reports and audit

#### `reports`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `title` | TEXT | no | | |
| `report_type` | TEXT | no | | `full_network`, `discovery`, `performance`, `diagnostics`, `port_scan`, `traffic`, `security`, `alerts`, `health`. |
| `format` | TEXT | no | | `pdf`, `csv`, `json`, `txt`. |
| `status` | TEXT | no | `'generating'` | `generating`, `ready`, `failed`. |
| `file_name` | TEXT | yes | `NULL` | |
| `file_path` | TEXT | yes | `NULL` | Absolute path under `userData/reports`. |
| `size_bytes` | INTEGER | yes | `NULL` | |
| `period_start` | DATETIME | yes | `NULL` | |
| `period_end` | DATETIME | yes | `NULL` | |
| `parameters` | JSON | no | `{}` | Sections, filters, snapshot metadata. |
| `is_pinned` | BOOLEAN | no | `0` | Pinned reports are exempt from retention. |
| `generated_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `generated_at` | DATETIME | yes | `NULL` | |
| `error` | TEXT | yes | `NULL` | |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_reports_created_at`, `ix_reports_status`, `ix_reports_report_type`, `ix_reports_is_pinned`.

#### `audit_logs`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | no | PK | |
| `user_id` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `username_snapshot` | TEXT | no | | Preserved if the user is deleted. |
| `role` | TEXT | no | | Role at the time of the action. |
| `action` | TEXT | no | | `auth.login`, `auth.logout`, `user.create`, `scan.start`, `capture.start`, `report.generate`, `settings.update`, `record.delete`, etc. |
| `resource_type` | TEXT | yes | `NULL` | |
| `resource_id` | TEXT | yes | `NULL` | String form of the ID. |
| `outcome` | TEXT | no | | `success`, `denied`, `failure`. |
| `ip_address` | TEXT | yes | `NULL` | |
| `request_id` | TEXT | yes | `NULL` | Correlates with logs. |
| `detail` | JSON | no | `{}` | Redacted context; never passwords/tokens. |
| `created_at` | DATETIME | no | now | |

Indexes: `ix_audit_logs_created_at`, `ix_audit_logs_user_created`, `ix_audit_logs_action`, `ix_audit_logs_outcome`.

#### `app_settings`

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `key` | TEXT | no | PK | Dotted key, e.g. `network.default_interface_id`. |
| `value` | JSON | no | | Validated against a settings schema before write. |
| `updated_by` | INTEGER | yes | `NULL` | FK → `users.id` `ON DELETE SET NULL`. |
| `updated_at` | DATETIME | no | now | |

Seeded keys include `setup_complete`, `network.default_interface_id`, `network.default_cidr`, `network.allow_public_targets`, `ping.timeout_ms`, `ping.count`, `monitoring.default_interval_s`, `capture.engine`, `capture.tshark_path`, `capture.max_duration_s`, `capture.max_packets`, `retention.default_days`, `notifications.enabled`, `reports.default_format`.

---

## 4. Relationships and invariants

| Invariant | Enforcement |
| --- | --- |
| Exactly one admin exists after setup; no default credentials | `POST /auth/setup` transaction + `setup_complete` setting; unique username. |
| A guest session has no user row | `auth_sessions.user_id IS NULL` and `role='guest'`; `is_guest=1`. |
| A user session has a user row | `role IN ('admin','standard')` implies `user_id IS NOT NULL` (service-enforced). |
| Only one default interface | Service transaction sets all others to `0` before setting one to `1`. |
| One primary address per device | Service clears the previous primary in the same transaction. |
| Duplicate IPs are detectable | `device_addresses` allows multiple devices per IP; `is_current` marks live observations. |
| A device with no MAC can still exist | `mac_address` is nullable; identity falls back to the first observed IP. |
| A port scan result belongs to exactly one scan | FK `ON DELETE CASCADE` + unique `(scan_id, port, protocol)`. |
| A capture file path stays under `userData/captures` | Service path builder + download path confinement check. |
| A report file path stays under `userData/reports` | Same. |
| Alerts never reference a deleted rule | `rule_key` is a string snapshot; the rule can be recreated. |
| Audit rows survive user deletion | `user_id` `SET NULL` + `username_snapshot`. |
| Open security findings survive retention | Retention deletes only `resolved`/`acknowledged` findings older than the cutoff. |
| Pinned reports survive retention | `is_pinned=1` excluded from cleanup. |

---

## 5. Index strategy

Indexes are chosen for the actual access paths:

| Query | Index |
| --- | --- |
| Login by username | `uq_users_username` |
| Validate session by token hash | `uq_auth_sessions_token_hash` |
| Expire sessions | `ix_auth_sessions_expires_at` |
| Recent login attempts for throttle | `ix_login_attempts_username_attempted_at`, `ix_login_attempts_ip_attempted_at` |
| Device list sorted by last seen | `ix_devices_last_seen_at` |
| Online devices | `ix_devices_is_online` |
| Address lookup / duplicate detection | `ix_device_addresses_ip`, `ix_device_addresses_interface_current` |
| Discovery history | `ix_discovery_sessions_created_at` |
| Monitoring history | `ix_monitoring_sessions_created_at` |
| Chart range for a session | `ix_performance_metrics_session_recorded` |
| Global metric range | `ix_performance_metrics_recorded_at` |
| Interface throughput range | `ix_interface_metrics_interface_recorded` |
| Diagnostic history by kind | `ix_diagnostic_results_kind_created` |
| Port scan history | `ix_port_scans_created_at` |
| Scan results by state | `ix_port_scan_results_scan_state` |
| Capture history | `ix_packet_captures_created_at` |
| Open alerts by time | `ix_alerts_status_triggered` |
| Alert dedup window | `ix_alerts_dedup_triggered` |
| Findings by severity/status | `ix_security_findings_severity_status` |
| Event timeline | `ix_network_events_occurred_at` |
| Report list | `ix_reports_created_at` |
| Audit search | `ix_audit_logs_created_at`, `ix_audit_logs_user_created` |

No index is added speculatively. `EXPLAIN QUERY PLAN` is checked for the five highest-volume queries before release.

---

## 6. Retention

Default retention: **90 days** for operational records. Retention runs at startup (bounded) and daily at 03:00 local time. Each run is audited with counts and duration.

| Table / data | Default | Action | Notes |
| --- | --- | --- | --- |
| `ping_results` | 90 d | Delete | Diagnostics history. |
| `performance_metrics` | 90 d | Delete | Monitoring aggregates. |
| `interface_metrics` | 90 d | Delete | |
| `diagnostic_results` | 90 d | Delete | |
| `discovery_sessions` | 90 d | Delete | Cascades `discovery_session_devices`; devices persist. |
| `monitoring_sessions` | 90 d | Delete | Cascades metrics; devices persist. |
| `port_scans` | 90 d | Delete | Cascades results. |
| `packet_captures` | 90 d | Delete row + pcap file + stats | File deletion is confirmed before the row is removed. |
| `security_findings` | 90 d after resolution | Delete | Open/acknowledged findings are preserved. |
| `alerts` | 90 d after resolution | Delete | Open/acknowledged alerts are preserved. |
| `notification_log` | 30 d | Delete | |
| `network_events` | 90 d | Delete | |
| `reports` | 90 d | Delete row + file | Pinned reports are preserved. |
| `login_attempts` | 30 d | Delete | |
| `auth_sessions` | expired + 7 d | Delete | Revoked sessions are kept 7 d for audit correlation. |
| `audit_logs` | 365 d | Delete | Configurable; essential security record. |
| `users` | — | Preserve | Never auto-deleted. |
| `network_interfaces` | — | Preserve | Refreshed in place. |
| `devices` | — | Preserve | Archive manually; history references are `SET NULL`. |
| `alert_rules` | — | Preserve | |
| `app_settings` | — | Preserve | |

**Cleanup mechanics:**

1. Compute the cutoff in UTC.
2. Delete in batches of 5,000 rows with `LIMIT` subqueries to avoid long locks.
3. Delete files only after their rows are selected and the path is confirmed under the data directory.
4. Run `PRAGMA wal_checkpoint(TRUNCATE)` after a large cleanup.
5. Run `PRAGMA optimize` weekly; run `VACUUM` only after a cleanup that removed more than 20% of the database, and only when no monitoring/capture is active.
6. If a cleanup batch fails, stop, log, and retry the next day; never leave a half-deleted capture file referenced by a row.

---

## 7. Migrations

- **Baseline:** `alembic/versions/0001_initial.py` creates all tables, indexes, and CHECK constraints.
- **Startup:** `db/migrations.py` runs `alembic.command.upgrade(config, "head")` in a worker thread before the app reports ready.
- **Backup:** before applying a migration, checkpoint WAL and copy `ocula.db` to `ocula.db.bak-<from_revision>`; keep the last two backups.
- **Failure:** the backend exits nonzero; the supervisor shows an error window with the log path. The database is not left in a partially migrated state (SQLite DDL is transactional for the supported statements).
- **Seeding:** `db/seed.py` is idempotent and runs after migrations. It inserts default alert rules, default settings, the common-port catalog, and the OUI data is read from a packaged file (not the database).
- **Downgrades:** not supported in production. A downgrade path is maintained only for development tests.
- **Testing:** every migration test starts from an empty temp file, runs `upgrade head`, asserts the schema, then runs the retention and seed routines.

Alembic files are packaged as data in the PyInstaller build and resolved through `core/paths.py` (handles `sys._MEIPASS` and onedir `_internal`).

---

## 8. Data volume and performance

Assumptions: one `/24` network, 60 devices, one monitoring session at 5 s interval, 10 s aggregation, 90-day retention.

| Table | Rows/day | Rows/90 days | Approx. size |
| --- | --- | --- | --- |
| `performance_metrics` | 8,640 | 777,600 | ~90 MB with indexes |
| `interface_metrics` | 8,640 | 777,600 | ~70 MB |
| `network_events` | < 500 | < 45,000 | < 10 MB |
| `alerts` | < 200 | < 18,000 | < 5 MB |
| `ping_results` (diagnostics only) | < 1,000 | < 90,000 | < 10 MB |
| `port_scan_results` (occasional) | — | < 100,000 | < 20 MB |
| **Total** | | | **~250–350 MB** |

The default retention keeps the database under the 500 MB target. The UI displays database and capture-folder sizes in Settings.

High-volume writes are batched:

- Monitoring samples are buffered in memory for 5 s or 50 rows, then inserted in one transaction.
- Interface counters are sampled with `psutil` and aggregated before insert.
- Capture packet metadata is never inserted per packet.
- WAL checkpoints run after large batches and on shutdown.

---

## 9. Backup and recovery

- **Automatic:** pre-migration backups (see §7).
- **Manual:** Settings → Data → "Create backup" (admin) copies the database (WAL checkpoint first) to `userData/backups/ocula-<timestamp>.db`; capture files are not included by default.
- **Restore:** not exposed in the UI in v1; documented as a manual procedure (stop app, replace `ocula.db`, restart). A restore UI is out of scope for the eight batches.
- **Corruption:** on startup, a quick `PRAGMA quick_check` runs only if the previous shutdown was unclean; a failure reports a fatal error with the backup location. Full `integrity_check` is available from Settings → Diagnostics.

---

## 10. Open database questions

| # | Question | Current decision |
| --- | --- | --- |
| 1 | Store every monitoring ping or only aggregates? | Aggregates only (`performance_metrics`); `ping_results` is for diagnostics/continuous ping. |
| 2 | Store per-packet metadata in SQLite? | No. Stream live; read bounded pages from the pcapng on demand. |
| 3 | How to identify a device that changes MAC? | Treat it as a new device; surface a `new_device` event. Manual merge is out of scope for v1. |
| 4 | Should reports be preserved indefinitely? | Default 90 days, with a `is_pinned` override. |
| 5 | Is a guest session row necessary? | Yes, for expiry, audit correlation, and uniform RBAC. Cleanup after 7 days past expiry. |
| 6 | Should audit logs be retained longer than operational data? | Yes, 365 days by default; configurable in Settings. |
