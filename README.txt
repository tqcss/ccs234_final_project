LINKLET
=======

CCS 234 - Communications and Networking

Linklet is a local web application for network monitoring and connection
diagnostics. The administrator can scan the local IPv4 /24 network, review
responding devices, test a host, and export a JSON report. User accounts can
check the connection of their own computer.

RUNNING THE PROJECT
-------------------

Requirements:
- Node.js 22.13 or newer (the built-in node:sqlite module is used)
- Windows with the built-in ping command

Run:
    node server.js

Then open http://127.0.0.1:3000 in your browser.

FIRST-TIME SETUP AND ACCOUNTS
-----------------------------

On first launch, create the administrator account. Its username defaults to
"admin"; choose a unique password of at least 12 characters. Do not use a
shared default password. After setup, users can sign up from the login screen.
Public sign-up creates user accounts only; admins can also create user or
additional administrator accounts in Account Management. Login requires
selecting the matching account type.

Account records and access-action records are stored in the SQLite database
data/linklet.db beside the server. Passwords are stored as salted scrypt
hashes, not plaintext. Keep this file private and back it up only to a trusted
location. Set LINKLET_DATA_DIR
to choose a different local folder for account storage. On startup, an
existing data/accounts.json file is imported into the database once and then
renamed to data/accounts.json.migrated as a backup. Login sessions are kept in
memory and expire after eight hours; restarting the server signs out all
sessions.

ROUTER/AP ACCESS CONTROL
------------------------

Administrator block, disconnect, and unblock controls are real actions.
Linklet first calls the configured router/AP controller. If that controller is
missing or fails, it falls back to the operating-system firewall.

Primary HTTP adapter. Configure these environment variables before starting
the server:

    LINKLET_ROUTER_MODEL=http
    LINKLET_ROUTER_URL=http://192.168.1.1
    LINKLET_ROUTER_NAME=My router
    LINKLET_ROUTER_BLOCK_PATH=/linklet/block
    LINKLET_ROUTER_UNBLOCK_PATH=/linklet/unblock
    LINKLET_ROUTER_DISCONNECT_PATH=/linklet/disconnect

The adapter sends POST requests with a JSON body such as
{"action":"block","ip":"192.168.1.25","mac":"aa:bb:cc:dd:ee:ff"} and treats a
2xx response as success. Optional authentication uses LINKLET_ROUTER_TOKEN, or
LINKLET_ROUTER_USERNAME and LINKLET_ROUTER_PASSWORD. Point the URL at your
router or at a small bridge running on it that implements these endpoints.

Command adapter. For routers/APs managed through a CLI or SSH, set MODEL to
"command" and provide commands containing the {ip} and {mac} placeholders:

    LINKLET_ROUTER_MODEL=command
    LINKLET_ROUTER_BLOCK_COMMAND=...
    LINKLET_ROUTER_UNBLOCK_COMMAND=...
    LINKLET_ROUTER_DISCONNECT_COMMAND=...

Use key-based SSH or the vendor CLI so commands do not wait for a password.

Fallback. Windows uses Windows Firewall rules named "Linklet <ip> In/Out".
Linux uses iptables INPUT/OUTPUT DROP rules and normally needs the server to
run with firewall privileges. Custom commands can be supplied with
LINKLET_FIREWALL_BLOCK_COMMAND and LINKLET_FIREWALL_UNBLOCK_COMMAND. The
fallback blocks traffic between the Linklet computer and the selected device
only; a fallback "disconnect" is reported as a block. Use Unblock to remove it.

Router credentials are read from the environment and are not stored by
Linklet. Keep them out of source control and shared scripts.

NETWORK AND ACCESS NOTES
------------------------

- The server listens on this computer only and scans the local /24 network.
- The default-route network adapter is used to avoid scanning virtual adapters.
- Scan progress and responding devices appear as the 254 local addresses are
  checked.
- Admin accounts can scan, manage accounts, and apply access actions. User
  accounts can test only this computer's connection.
- Windows firewall settings may affect whether ping responses are received.
- The application uses only Node.js built-in modules; no dependency
  installation is needed.

DESIGN
------

The interface uses a minimalist pixel-inspired style with a soft slate-blue,
warm ivory, and apricot complementary palette.
