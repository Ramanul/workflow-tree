# Changes

## 1.2.1

- A page with a one-minute film, a numbered guide of the screen and an example you can try in the browser:
  https://ramanul.github.io/workflow-tree/
- Uses less of the computer. With nothing to do, the Plain theme went from about 10% of one processor core to 2%, and a window
  you are not working in from about 22% to 12%.
- `git` is asked only about the session you opened. Before, it was started again and again for every open session.
- Reading the changed files no longer updates git's own index file in your project.
- Without a working graphics card the app now changes to the plain drawing by itself. Before, the 3D themes could keep two
  processor cores busy.
- The browser page started with `--demo` says that its sessions are made up. Before, its label said "Real data".
- The buttons of the top bar stay inside the window at any width, also with the wider letters of Linux.
- New descriptions: what each part of the screen does, what the computer needs and how much the app uses.
- Privacy: session titles (which Claude Code may populate with the start of a prompt) are now masked by default in `/obs` (opt back in with `?titles=1`), stripped server-side in **On your phone**, and toggleable via **Hide titles** in the main window and Settings.
- Positioning & CI: clarified Claude Code focus (`npx github:Ramanul/workflow-tree` first, explicit disclaimer for Claude Code 2.1.355), and expanded CI matrix to Node 20, 22, 24, and 26.

## 1.2.0

First public code: the tree, eight themes, sessions and history, cost estimate, alerts, phone page, browser and OBS modes,
OpenTelemetry receiver, git summary.
