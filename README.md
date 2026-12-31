# Workflow Tree

![License](https://img.shields.io/github/license/Ramanul/workflow-tree) ![Release](https://img.shields.io/github/v/release/Ramanul/workflow-tree) ![CI](https://img.shields.io/github/actions/workflow/status/Ramanul/workflow-tree/ci.yml)

**Which of your AI sessions is waiting for you?**  
One local, read-only screen for parallel Claude Code sessions: see at a glance which one is **working**, which one **finished or needs your approval** (**Your turn**), and which one is **stuck** (two sessions editing the same file or a repeated Edit > Test failure).  
Read-only · local-only · 0 runtime dependencies (CLI) · no account · no telemetry · MIT  
*Unofficial, not affiliated with Anthropic. Tested with Claude Code 2.1.355.*

**[Try the live browser demo (nothing to install)](https://ramanul.github.io/workflow-tree/demo/)** · [One-minute film & guide](https://ramanul.github.io/workflow-tree/) · [Citește în română](README.ro.md)

[![Workflow Tree in use: a click on “Your turn” opens the session that waits](docs/film/loop.en.gif)](https://ramanul.github.io/workflow-tree/)

### Try it in 3 steps

1. **Run one command** (Node.js 20+ and Git — 0 runtime deps, no SmartScreen warning):
   ```
   npx github:Ramanul/workflow-tree
   ```
   *(No Claude Code installed yet? Run `npx github:Ramanul/workflow-tree --demo` or open the [browser demo](https://ramanul.github.io/workflow-tree/demo/).)*
2. **Send a message in Claude Code** — Workflow Tree reads `~/.claude` (or `CLAUDE_CONFIG_DIR` / `--dir=<path>`) read-only; your session appears on the tree in a few seconds.
3. **Click _Your turn_** — jump straight to any session that finished, asked a question, or waits for approval.

*Prefer a standalone Windows window? [Download the portable zip (unsigned)](#start-it) and [verify checksum & provenance](#trust).*

Workflow Tree only looks: it cannot write to a session, stop it or approve anything. You do not need to be a programmer to read it — point at any knot on the tree for a plain explanation.

*Disclosure: built by directing AI coding tools (mostly Claude Code) and testing every change locally. The full test
suite, CI, and architecture are public in this repository.*

## What you see on the screen

![One session opened in the Plain theme, with example data](docs/open-session.png)

| Part | What it tells you | What you can do with it |
| --- | --- | --- |
| **Now** (top left) | how many sessions are working this moment | |
| **Your turn** (top) | how many sessions finished, asked you something or need your approval | click it to jump to the first one |
| **API equiv.** (top) | what the current work would cost at public API prices; an estimate, not your bill | turn it off in Settings if you pay a flat subscription |
| **The tree** (middle) | the kinds of work, from the bottom up: your request, looking things up, reading the project, thinking, editing files, running commands, testing. Each knot says how many times and what was last | point at a knot for its explanation |
| **Threads on the trunk** | one thread is one session at work; it ends at the step where that session is now | |
| **Sessions** (right) | one card per session: its name, its state, what it does and for how long | click a card: the tree shows only that session, and the card opens with its folder, branch, model, duration, tokens, changed files and last turns |
| **What happened** (right) | the latest actions, with the time and whether they worked | |
| **Copy summary / Save .md** | a short text report: kinds of work, times and results, never your messages | paste it in a note or a message |

Colours mean the same in every theme: **blue** works, **green** worked, **yellow** waits for you, **red** is an error,
**grey** was not used.

It can also warn you when two sessions edit the same file, or when one keeps repeating the same failing test.

Did you try it? [Two sentences about how it went](https://github.com/Ramanul/workflow-tree/issues/new?template=feedback.yml) help more than a star.

## What your computer needs

| | Minimum | Good to know |
| --- | --- | --- |
| System | Windows 10 or 11, 64-bit | tested on Windows 11 x64 only, see [Where it runs](#where-it-runs) |
| Memory | about 400 MB free | it uses 250 to 390 MB |
| Disk | 380 MB | the download is about 150 MB |
| Graphics card | any that works with today's browsers | without one, the app switches by itself to the plain drawing |
| Internet | not needed | only to download it |
| Claude Code | installed on the same computer | without it you can still open the built-in example |

**How much it uses.** Measured on a 2016 processor (Xeon E5-2673 v4, 2.3 GHz) with a GTX 1060 3 GB, Windows 11, on a computer
that was also doing other work. The processor numbers are parts of **one core**; Task Manager divides them by the number
of threads, so 30% of one core shows there as about 4% on a processor with 8 threads.

| The window is | 3D themes | Plain, High contrast, Light |
| --- | --- | --- |
| in front, sessions working | about 30%, drawn 30 times a second | 20 to 25% |
| in front, nothing working | about 17 to 22% | 2% |
| visible, but you work in another window | about 12% | less |
| minimised | 2 to 3% | 2 to 3% |

- A dozen open sessions add 10 to 15% of a core for reading their files, and on a busy computer the total went up to 70%.
- The graphics card was 2 to 11% used at 1920 x 1040, in every theme. An integrated one will be used more; that is not measured.

**On a laptop or an older computer:** choose the **Plain** theme and turn on **Settings > Pause animation when window loses
focus**. If your system is set to show fewer animations, the 3D themes move much more slowly.

## Start it

**Recommended — CLI in your browser (any system with [Node.js](https://nodejs.org) 20 or newer and Git, 0 runtime deps, no SmartScreen warning):**

```
npx github:Ramanul/workflow-tree
```

Or from source: `node bin/workflow-tree.js` (opens `127.0.0.1` only; add `--no-open` for a live terminal line, or `--dir=<path>` for WSL/custom logs).

**Windows portable zip (optional desktop app, unsigned):** download the zip from the [latest release](https://github.com/Ramanul/workflow-tree/releases/latest), unpack it
anywhere, even on a USB stick, and open `Workflow Tree.exe`. There is no installer. Its settings stay in the folder
`WorkflowTree-data` next to the program, so deleting the folder removes everything.

The desktop `.exe` is not signed yet, so Windows SmartScreen may warn you the first time. If you downloaded it from this page, choose *More info*,
then *Run anyway*. The program file is Electron's official one, unchanged, which is why it has Electron's icon in the
folder. If Smart App Control blocks it on your computer, leave that protection on and use `npx github:Ramanul/workflow-tree` or run from source instead.

Then:

1. Open Claude Code and send it a message, as you always do. The session appears in the tree in a few seconds.
2. No Claude Code on this computer? Press **See an example**. It is always marked as made-up data.
3. Pick a theme and a language in the top bar. **How to read it** explains the drawing.

**Desktop app from source:**

```
npm install
npm start
```

## Settings

Press **Settings** in the top bar. Everything stays on your computer.

| Setting | What it does | At first |
| --- | --- | --- |
| Estimated cost, budget threshold | the price of the work at public API prices; warns at 80% and 100% of your limit. Models it does not know say *cost unknown* | on, no limit |
| Multi-agent alerts | marks two sessions editing the same file, and a repeated Edit > Test failure | on |
| Git diff summary | in an opened card: the names of changed files and how many lines, read with `git diff`, never their contents | on |
| Hide session titles | replaces session titles with the folder name for screenshots; always on by default in `/obs` (unless `?titles=1`) and on the phone view | off |
| Other AI agents (OTLP) | see below | off |
| Sound, screen notifications | tell you when it is your turn | off |
| Count in window title | `(2) Workflow Tree` while two sessions wait for you | on |
| Turn history, keep after closing | the last 50 turns of a session; kept after closing only if you ask | on, off |
| Narrow sidebar | one thin column, to stand next to your editor | off |
| Always on top | keeps the desktop window above other apps (handy with the narrow sidebar and Plain theme) | off |
| Pause animation when window loses focus | no movement while you work in another window | off |

## Other ways to use it

- **In the browser, without Electron:** `node bin/workflow-tree.js` opens the same page at `127.0.0.1`, for this computer only.
  `--no-open` keeps a live line in the terminal instead. Use `--dir=<path>` (or `CLAUDE_CONFIG_DIR`) if your logs live in
  a custom folder or inside WSL (for example `\\wsl$\Ubuntu\home\<user>\.claude` on Windows).
- **In a stream or recording (OBS):** add `/obs` as a Browser Source, or `/obs?compact=1` for a small box. Session titles
  are hidden by default on `/obs` so prompt snippets never appear on stream (pass `?titles=1` to show them). The key `K`
  changes the background. Setup guide: [OBS.md](OBS.md).
- **A session file from somewhere else:** drop a `.jsonl` file on the window. It is read there and sent nowhere.
- **Experimental — other AI agents via local OTLP:** with the OTLP setting (or `--otlp`), the app listens on
  `127.0.0.1:4318` for programs that report through OpenTelemetry and are set to send there. Prompts, answers and error
  texts are thrown away on arrival. Tested with synthetic payloads only, not yet with each real agent.
- **Your own colours:** see [THEMES.md](THEMES.md).

## On your phone

*(Experimental — not yet tested on a physical phone.)*

AI agents run on the computer, so the phone is a window to it. Press **On your phone**, turn it on and scan the code.
The page opens in the phone's browser, with nothing to install. Phone and computer must be on the same Wi-Fi.

It is off until you turn it on, it can only look, session titles are stripped on the server automatically, and the code
changes every time. The page travels unencrypted inside your own network, so use it at home and not on public Wi-Fi.

<a id="trust"></a>

## Trust & how to verify

- **Read-only on disk:** reads Claude Code session files (`~/.claude` or `CLAUDE_CONFIG_DIR`) and asks `git` only for the
  changed files of the session you opened, without touching git's index. Verified by `test/files.test.js` (*"nothing on
  the disk is changed by reading"*) and `test/git-stat.test.js` (*"reading the changes never writes in the project"*).
- **No outbound network:** no account, no statistics, no update check. Verified by `test/window.test.js` (*"the app opens
  no connection of its own and loads nothing from the internet"*).
- **Strict loopback servers:** the CLI web UI (`core/local-server.js`) and opt-in OTLP receiver (`core/otlp.js`) bind
  strictly to `127.0.0.1`, enforce strict `Host` validation, reject cross-site/`Origin` requests, and send zero CORS
  headers. The optional phone view (`core/share.js`) is off by default, binds to one private address only, and uses a
  fresh 128-bit random key in the URL fragment (`#...`).
- **No prompt content:** never shows your messages or the contents of your files: only the kind of work, the name of a
  file or program, the time and the result. When something cannot be known, it says "not known" or "estimate" instead of
  guessing.
- <a id="verify-your-download"></a>**Verify your download:** portable release builds include `SHA256SUMS.txt` and GitHub build
  provenance attestations. You can verify any archive with:
  ```
  sha256sum -c SHA256SUMS.txt
  gh attestation verify <archive-file> --repo Ramanul/workflow-tree
  ```

See also [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md).

The format of those files is not an official interface. If Claude Code changes it, sessions may not show until the app
is updated; the app then says how many it could not read. Built and checked with Claude Code 2.1.355.

## How is this different?

| Compared to | Difference |
| --- | --- |
| Usage monitors (e.g. token/cost CLIs) | Workflow Tree focuses on **live attention** ("who is waiting for me?") plus cross-session file-collision and repeated test-failure alerts. |
| Session orchestrators / tmux wrappers | Workflow Tree is strictly **read-only**: it cannot send input, approve prompts, or kill a session — it cannot break your work. |
| Hooks / statusLine scripts | Shows all parallel sessions at once in one calm screen (plus an optional `/obs` overlay), without modifying your Claude Code settings. |
| Grafana + OpenTelemetry | Zero setup for Claude Code (reads `~/.claude` directly), zero external services; optional local OTLP receiver (`127.0.0.1:4318`) when you want other agents too. |

## Themes

Deep sea, Light of Ra, Alien mind, Hologram and Beyond are drawn live by the graphics card. Plain, High contrast and Light are
simple drawings.

| | |
| --- | --- |
| ![Light of Ra](docs/light-of-ra.png) | ![Alien mind](docs/alien-mind.png) |
| ![Hologram](docs/hologram.png) | ![Beyond](docs/beyond.png) |
| ![Light](docs/lumina.png) | ![Settings](docs/settings.png) |

## Where it runs

| System | State |
| --- | --- |
| Windows 11 x64 | tested |
| Windows 10 x64 | should work (Electron supports it), not tested |
| Windows ARM | can be built, not tested on a real ARM computer |
| Linux, macOS | verified by CI; not yet tested locally on physical macOS/Linux hardware |
| Android, iPhone, iPad | through **On your phone**, not tried on a real phone yet |

## Known limits

- It is made for Claude Code. Other agents show only if they report through OpenTelemetry, and with fewer details.
- A command open for more than two minutes may be working or waiting for your approval. The files do not say which, so
  the app says both.
- Sessions from the last 24 hours are shown, at most 40; open ones are never left out.

## For developers

`npm test` runs the tests. `core/` reads and understands the files, `ui/` draws. `npm run pack` makes the portable copy, and
`npm run build:web` the static example in `docs/demo/`. What changed in each version: [CHANGELOG.md](CHANGELOG.md).

## Support

Free, with nothing locked. If it saves you time, you can support it here: <https://ko-fi.com/ramanul>. A bug report helps just as
much.

MIT licence, see [LICENSE](LICENSE). Other people's software: [THIRD-PARTY.md](THIRD-PARTY.md). An independent project,
not made or endorsed by Anthropic.
