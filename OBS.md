# OBS Overlay Guide

Workflow Tree includes a clean, local-only Browser Source overlay so you can show your parallel Claude Code sessions on stream or in recordings — with **zero prompt text, code, or file contents** exposed.

## Quick setup

1. Start the local CLI server:
   ```
   node bin/workflow-tree.js --no-open
   ```
   *(Or use `--dir=<path>` if your Claude Code logs live in WSL or a custom folder.)*
2. In OBS Studio, click **+** under **Sources** → **Browser**.
3. Use one of these URLs:
   - Full tree overlay: `http://127.0.0.1:4810/obs` — recommended size **`1280 × 720`**
   - Compact corner widget: `http://127.0.0.1:4810/obs?compact=1` — recommended size **`420 × 260`**
4. Click **Interact** on the Browser Source and press **`K`** to cycle backgrounds (transparent / black / green chroma key).
5. Turn on **Settings → 3D effects in OBS mode** only if you want GPU effects; default OBS mode stays flat and lightweight.

## Privacy note

- The overlay reads strictly from `127.0.0.1` and never displays prompt messages, assistant responses, or file contents.
- Sensitive file names are redacted automatically; still, review your project/session names before going live on a public stream.
