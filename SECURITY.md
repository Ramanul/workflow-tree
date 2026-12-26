# Security Policy

Workflow Tree is a local-first, read-only desktop and CLI tool. It does not send data to any remote server and has no accounts, cloud backend, or auto-updater.

## Reporting a Vulnerability

Please do **not** open a public issue with details that could affect other users. Report security issues privately via GitHub's **Report a vulnerability** button under the **Security** tab of this repository (or open a minimal issue asking for a private contact without posting exploit details).

Please include:
- The version and operating system (and whether you used the desktop app, CLI, OBS overlay, OTLP receiver, or phone view)
- Steps to reproduce
- Expected vs. actual behavior

## Security Model (Summary)

- **Read-only access:** reads Claude Code session files (`~/.claude` or `CLAUDE_CONFIG_DIR`) and optional read-only `git diff` statistics without modifying session files or the git index.
- **Loopback by default:** the CLI web UI (`core/local-server.js`) and opt-in OTLP receiver (`core/otlp.js`) bind strictly to `127.0.0.1`, enforce strict `Host` header validation, reject `Origin` / cross-site fetch requests, and send zero CORS headers.
- **Phone view (`core/share.js`):** off until explicitly enabled. When turned on, it listens on one private LAN address only, validates `Host`, and requires a fresh 128-bit random token kept in the URL fragment (`#...`), which browsers do not transmit over the network. Traffic on the LAN is unencrypted HTTP — use it only on a trusted home network.
- **Unsigned binaries:** portable Windows zips are not code-signed yet. Release builds generate `SHA256SUMS.txt` and GitHub build provenance attestations (`gh attestation verify`).
- **Supported version:** security fixes target the latest release line (`1.2.x`).
