# Privacy Policy

Workflow Tree runs entirely on your own computer.

## What we collect

**Nothing.** There are no user accounts, no analytics, no telemetry, no crash reporters, no update checks, and no remote servers operated by this project.

## What the app reads locally

- **Claude Code session logs** in `~/.claude` (or the folder set by `CLAUDE_CONFIG_DIR`), read-only. Prompt messages, assistant text, and file contents are never rendered in the UI, summary exports, or phone view — only work categories, sanitized file/program names, timestamps, token counts, and outcomes. Because Claude Code may store the beginning of a prompt as a session's display title, session titles are masked by default in `/obs` (unless `?titles=1` is passed), stripped server-side in **On your phone**, and can be hidden in the main window with **Hide titles**.
- **Git diff stats** (optional, on by default): when you open a session card, the app queries `git` for changed file names and line counts only, without updating git's index file and without reading file contents.
- **OpenTelemetry (OTLP)** (off by default): when enabled, listens on `127.0.0.1:4318`. Any prompt, completion, or error text attributes are discarded on arrival; only allowlisted metadata is kept in memory.
- **Drag-and-drop `.jsonl` files:** parsed locally inside your browser/window; zero uploads.

## Local storage

Settings and optional turn history (only if you enable "keep after closing") are stored locally in the app data folder (next to the executable in `WorkflowTree-data` for the portable build, or in your browser's local storage for the web demo). Deleting that folder clears everything.

## Optional support

Workflow Tree is free and MIT-licensed. If you choose to support it externally via Ko-fi, that transaction happens solely on Ko-fi and its payment processor — Workflow Tree itself never processes or sees payment data.
