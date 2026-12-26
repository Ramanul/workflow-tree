# Workflow Tree

**See what your AI coding sessions are doing right now, as a living tree.** Free, open source, in English and Romanian.

![The tree in the Deep sea theme, with example data](docs/deep-sea.png)

When several Claude Code sessions run at once, it is hard to know which one works, which one finished and which one is
waiting for you. Workflow Tree answers that in one look:

- **Now**: how many sessions are working, and on what: reading the project, editing files, running commands, testing.
- **Your turn**: which sessions finished or asked you something.
- **What happened**: the latest actions, with the time and whether they worked.

You do not need to be a programmer to read it. Every step has a plain explanation: point at it.

## Start it

**Windows:** download the zip for your computer (`x64` for most, `arm64` for Snapdragon laptops), unpack it anywhere,
even on a USB stick, and open `Workflow Tree.exe`. There is no installer. Its settings stay in the folder
`WorkflowTree-data` next to the program, so deleting the folder removes everything.

The app is not signed yet, so Windows may warn you the first time. If you downloaded it from this page, choose *More info*,
then *Run anyway*. The program file is Electron's official one, unchanged, which is why it has Electron's icon in the
folder. If Smart App Control blocks it on your computer, leave that protection on and start the app from source instead.

**From source, on any system with [Node.js](https://nodejs.org) 22.12 or newer:**

```
npm install
npm start
```

**Fast browser CLI (zero Electron, starts on `127.0.0.1`):**

```
node bin/workflow-tree.js
node bin/workflow-tree.js --demo --no-open   # live terminal ticker
```

For OBS Studio Browser Source, open `/obs` (or `/obs?compact=1` for a small floating capsule) and press `K` to cycle background chroma (`transparent` / `#000000` / `#00ff00`).

- **Multi-agent OTLP receiver (opt-in, off by default)** on `127.0.0.1:4318` (`/v1/traces` and `/v1/logs`). Enable in **Settings** (desktop) or pass `--otlp` / `--otlp=<port>` to the CLI to watch Codex, Cursor, OpenCode or any OpenTelemetry agent alongside Claude Code. Strict attribute allowlist: prompts, completions and exception text are dropped on arrival.
- **Read-only Git diff summary** & **Open folder** button inside the selected session card (desktop only; hidden on phone/LAN; sensitive file names redacted).
- **Drag-and-drop local `.jsonl`** — drop any session file onto the window or the static web demo (`npm run build:web` builds `docs/demo/` for GitHub Pages) to inspect it locally with zero upload.
- **Custom themes:** see [THEMES.md](THEMES.md).

No Claude Code on this computer? Press **See an example**. It is always marked as made-up data.

## Settings & v1.1 features

Press **Settings** in the top bar to toggle each feature locally:

- **Estimated cost (API equivalent)** & optional **budget threshold** (offline price table; unknown models stay marked *cost unknown*, local models show `$0.00`).
- **Multi-agent health alerts** for file collisions (hashed locally without exposing full paths) and repeated Edit -> Test failure loops.
- **Subtle sound**, **screen notifications** (opt-in) and **title bar count** when a session waits for you.
- **Turn history (last 50 turns)** with optional persistence after closing (off by default) and **Copy / Save `.md` summary** (metadata only, sensitive file names redacted).
- **Narrow sidebar mode**, **Light theme**, **3D effects in OBS** and **pause animation on blur** (by default drops to 0 FPS only when hidden so dual-monitor setups stay alive).

| System | State |
| --- | --- |
| Windows x64 | tested |
| Windows ARM | built, not tested on a real ARM computer yet |
| Linux, macOS | can be built with `npm run pack` on that system, not tested yet |
| Android, iPhone, iPad | through **On your phone**, see below, not tried on a real phone yet |

## On your phone

AI agents run on the computer, so the phone is a window to it. Press **On your phone**, turn it on and scan the code.
The page opens in the phone's browser, with nothing to install. Phone and computer must be on the same Wi-Fi.

It is off until you turn it on, it can only look, and the code changes every time. The page travels unencrypted inside
your own network, so use it at home and not on public Wi-Fi.

## What it reads

- It reads the session files Claude Code already keeps on your computer (`~/.claude`). It changes nothing.
- It sends nothing to the internet: no account, no statistics, no update check.
- It never shows your messages or the contents of your files: only the kind of work, the name of a file or program, the
  time and the result.
- When something cannot be known, it says "not known" or "estimate" instead of guessing.

The format of those files is not an official interface. If Claude Code changes it, sessions may not show until the app
is updated; the app then says how many it could not read. Built and checked with Claude Code 2.1.355.

## Themes

Deep sea, Light of Ra, Alien mind, Hologram, Beyond, Plain, High contrast and Light. The first five are drawn live by the
graphics card. Colours keep their meaning in all of them: blue works, green worked, yellow waits, red is an error.

| | |
| --- | --- |
| ![Light](docs/lumina.png) | ![Settings](docs/settings.png) |

| | |
| --- | --- |
| ![Light of Ra](docs/light-of-ra.png) | ![Alien mind](docs/alien-mind.png) |
| ![Hologram](docs/hologram.png) | ![Beyond](docs/beyond.png) |

## Known limits

- Only Claude Code for now.
- A command open for more than two minutes may be working or waiting for your approval. The files do not say which, so
  the app says both.
- Sessions from the last 24 hours are shown, at most 40; open ones are never left out.

## For developers

`npm test` runs the tests. `core/` reads and understands the files, `ui/` draws. `npm run pack` makes the portable copy.

## Support

Free, with nothing locked. If it saves you time, you can support it here: <https://ko-fi.com/ramanul>. A bug report helps just as
much.

MIT licence, see [LICENSE](LICENSE). Other people's software: [THIRD-PARTY.md](THIRD-PARTY.md). An independent project,
not made or endorsed by Anthropic.
