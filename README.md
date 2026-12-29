# Focus JP

I built Focus JP as an independent Electron project to explore a small interaction on macOS. Can someone start a study session from the menu bar without switching away from their work?

The Japanese-language interface offers 25-minute, 50-minute, and custom sessions. You can use the timer on its own or select groups of distracting sites to block.

Macのメニューバーから集中時間を設定できる試作アプリです。タイマーだけでも使えます。

## Project status

This is a development prototype. There is no packaged release. The site blocker edits `/etc/hosts` with administrator privileges, and an interrupted session may leave entries behind. The current Electron configuration also disables sandboxing.

**For a timer-only preview**, use an isolated development environment. Before starting a session, open settings, clear **hostsファイルを使用してブロックする**, and leave it off. The timer does not need administrator access.

## How it works

| Component | Responsibility |
| --- | --- |
| [Menu bar and main process](src/main/main.js) | Creates the tray menu, stores preferences, and manages optional domain blocking. |
| [Preload bridge](src/preload.js) | Connects the interface to the main process through Electron IPC. |
| [Timer interface](src/renderer/renderer.js) | Handles duration presets, custom input, the countdown, and early stops. |
| [Preferences](src/renderer/preferences.js) | Saves launch-at-login, blocking, and notification choices. |

## Local development

With Node.js and npm installed on macOS, run these commands in the project directory.

```sh
npm ci
npm run dev
```

Before a public release, the main priorities are to restore sandboxing, recover cleanly after an unexpected quit, and cancel pending timers when a session ends early.
