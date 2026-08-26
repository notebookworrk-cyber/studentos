# StudentOS

![Version](https://img.shields.io/badge/version-3.4.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Electron](https://img.shields.io/badge/Electron-43-47848f)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6)
![Tests](https://img.shields.io/badge/tests-69%2F69-brightgreen)

An all-in-one desktop OS for students. Tasks, calendar, notes, study planner, focus timer, projects, research, browser, terminal, and a local AI assistant — everything runs on your machine, no account required.

## Features

| Module | What it does |
|---|---|
| **Tasks & Calendar** | Today/upcoming/completed views, recurring events, deadline reminders, notifications |
| **Notes & Files** | Markdown editor with folders, tags, favorites, full-text search |
| **Study Planner** | Subjects, topics, materials, flashcards with spaced repetition, quizzes |
| **Focus & Lock-In** | Pomodoro timer, immersive lock-in sessions with session reviews |
| **Projects** | Track work with tasks, notes, goals, and progress |
| **Research** | Collect papers, articles, videos, and books with annotations |
| **AI Assistant** | BYOK cloud providers (OpenAI, Groq, Ollama, etc.) or bundled offline model — chat, plan-my-day, study tools |
| **Browser & Terminal** | Real Chromium tabs (WebContentsView) and system terminal (node-pty + xterm.js) |
| **Global Search** | Fuzzy search everything from one command palette (`Ctrl+K`) |
| **Stats & Gamification** | XP, streaks, achievements, focus heatmaps, subject breakdowns |
| **Backup & Restore** | One-click export/import, daily auto-backups, auto-update |

## Install

Download the latest installer from [Releases](https://github.com/notebookworrk-cyber/studentos/releases) and run it.

> Windows may show a SmartScreen warning because the app is not code-signed. Click **More info -> Run anyway** to install.

By installing you agree to the [Terms and Conditions](TERMS.md) (also shown at first launch).

The installer bundles the local AI model (~385 MB download). Cloud AI (BYOK) works without the local model.

**Auto-updates:** StudentOS checks for updates on startup and periodically while running. When an update is available, you get a notification with real release notes and download size. Background download, restart to install.

## Development

```bash
npm install

npm run dev              # web preview at localhost:5173
npm run build            # production build (dist/)
npx tsc -b               # typecheck only

# Desktop mode (real terminal + browser)
$env:STUDENTOS_DEV="1"
$env:ELECTRON_START_URL="http://localhost:5173"
node_modules\.bin\electron.cmd .
```

### Tests

```bash
npx vitest run           # 69 tests across 5 suites
```

## Architecture

```
src/
  state/os.tsx           # Single source of truth (all app state)
  components/<module>/   # 16 pages (home, tasks, calendar, notes, ...)
  lib/                   # date, format, planning, AI helpers
  styles/                # design tokens + per-module CSS
electron/
  main.js                # Window lifecycle, CSP, security guards
  preload.cjs            # Secure IPC bridge (contextIsolation + sandbox)
  ipc.js                 # All IPC handlers
  browser.js             # WebContentsView tab manager
  terminal.js            # PTY manager (node-pty via child process)
  ai/                    # LLM worker, cloud client, key storage
  updater.js             # electron-updater (GitHub Releases)
```

**Key design decisions:**
- `asar: false` + `npmRebuild: false` — node-pty must stay Node ABI-compatible
- Hardware acceleration disabled by default — GPU sandbox disabled for driver compatibility
- CSP enforced in production, permissions denied by default
- All AI API keys encrypted via OS keychain (DPAPI/safeStorage)

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite
- **Desktop:** Electron 43
- **Terminal:** node-pty + xterm.js
- **Browser:** WebContentsView (Chromium)
- **AI:** node-llama-cpp (local) + OpenAI-compatible API (cloud BYOK)
- **Updates:** electron-updater + GitHub Releases
- **Testing:** Vitest
- **Packaging:** electron-builder (NSIS)

## Security

StudentOS takes security seriously. See [SECURITY.md](SECURITY.md) for the vulnerability reporting policy.

Key security measures:
- Content Security Policy enforced in production
- Context isolation + sandbox on all Electron windows
- No `nodeIntegration` anywhere — renderer cannot access Node.js APIs
- API keys encrypted at rest via OS keychain (never exposed to renderer)
- All `shell.openExternal` calls restricted to http/https
- Permission requests (camera, mic, geolocation) denied by default
- Local AI worker uses random per-launch auth token on localhost

## License

[MIT](LICENSE)
