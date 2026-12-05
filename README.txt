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

Account records are stored in the SQLite database data/linklet.db beside the
server. Passwords are stored as salted scrypt hashes, not plaintext. Keep this
file private and back it up only to a trusted location. Set LINKLET_DATA_DIR
to choose a different local folder for account storage. On startup, an
existing data/accounts.json file is imported into the database once and then
renamed to data/accounts.json.migrated as a backup. Login sessions are kept in
memory and expire after eight hours; restarting the server signs out all
sessions.

NETWORK AND ACCESS NOTES
------------------------

- The server listens on this computer only and scans the local /24 network.
- The default-route network adapter is used to avoid scanning virtual adapters.
- Scan progress and responding devices appear as the 254 local addresses are
  checked.
- Admin accounts can scan and manage accounts. User accounts can test only
  this computer's connection.
- Admin block/disconnect controls are previews only; they do not change router
  access or disconnect devices.
- Windows firewall settings may affect whether ping responses are received.
- The application uses only Node.js built-in modules; no dependency
  installation is needed.

DESIGN
------

The interface uses a minimalist pixel-inspired style with a soft slate-blue,
warm ivory, and apricot complementary palette.
