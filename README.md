# Harbor for macOS

Harbor is an independent Mac workspace for the Codex CLI. Start several coding tasks, compare two models on the same prompt, review changes and open a terminal beside the conversation.

[**Download the universal Mac app**](https://github.com/allthingssecurity/HarborMac/releases/latest) · [Codex CLI setup](https://developers.openai.com/codex/cli/) · [Report an issue](https://github.com/allthingssecurity/HarborMac/issues)

![Harbor showing the composer and project sidebar in a temporary sample repository](docs/workspace.png)

## Install

1. Use macOS 14 or newer. The ZIP includes Apple silicon and Intel code. Runtime testing was on Apple silicon.
2. Install the [Codex CLI](https://developers.openai.com/codex/cli/), then run `codex login` in Terminal if needed. Check `codex --version` and `codex login status`. Each user needs their own account and model access. For Git features, install the Apple command line tools with `xcode-select --install` if needed.
3. Download the ZIP and `SHA256SUMS` from the [release](https://github.com/allthingssecurity/HarborMac/releases/latest). From the download directory, run `shasum -a 256 -c SHA256SUMS`. Expand the ZIP and drag Harbor.app into Applications.
4. Open Harbor and press **⌘O** to select a trusted project. Try **Explain this project** and press Return. The initial agent mode is **Read only**. Choose **Workspace write** when you want the agent to edit files.

The release is ad-hoc signed. It has no Apple Developer ID signature or Apple notarization. macOS may block the first launch. If you trust the source and verified the download, follow [Apple’s instructions for reviewing a blocked app](https://support.apple.com/en-us/102445). You can also build from source below.

## Work in Harbor

| Shortcut | What it does |
| --- | --- |
| ⌘N · ⌘O | Start another thread or open a project |
| ⌘K · ⌘F | Search commands or thread titles |
| ⌘1 · ⌘S | Browse and save UTF-8 files under 2 MB |
| ⌘2 | Review diffs, stage files, commit or create a worktree |
| ⌘3 | Write local project notes and insert them into a prompt |
| ⌘4 | Track active tasks and compare two models side by side |
| ⌘J | Toggle a per-project zsh terminal |
| ⌘B · ⌘, | Toggle the sidebar or open settings |
| ⇧⌘E | Export a conversation as Markdown |

- **Conversations** stream replies and command activity. Send a follow-up during a task to steer it. Stop, fork, pin, rename, archive, compact or set a goal through the thread controls. A goal can trigger further turns.
- **Library** saves prompt templates, attaches installed skills and lists installed plugins and MCP tools. Use the paperclip for local images and file references. A non-image attachment adds its path to your prompt.
- **Activity** runs a comparison in two read-only threads. Both runs use your quota. Use separate Git worktrees for parallel write tasks to avoid overlapping edits.
- **Automations** run hourly, daily or weekly while Harbor is open. After a missed interval, one run can start when Harbor reopens. Scheduled runs request a read-only filesystem sandbox and disable interactive approvals. Configured integrations may have separate permissions. Schedule only prompts and projects you trust.
- **Settings** follows the system appearance or uses a light or dark theme. Available models, reasoning options and usage information depend on your account.

## How it works

Harbor uses AppKit and a local WKWebView. It launches `codex app-server` as a child process and exchanges JSON messages over standard input and output. It uses the CLI’s existing credentials, thread history, local configuration and tools. Model requests and tool calls can send data to the configured providers. No account credentials or model access are included with the app.

Harbor writes local preferences, pinned thread IDs, project paths, notes, templates and schedules to `~/Library/Application Support/Harbor/workspace.json` in plain text. Keep secrets out of these fields. Conversation changes such as archiving affect the shared Codex history. Quit Harbor before removing its preferences.

The agent sandbox applies to agent operations. The terminal, manual saves and Git commands run with your Mac user's permissions. Git hooks and shell startup files may execute code. Review approval requests carefully. Closing Harbor interrupts local tasks and terminals.

Harbor is independent of OpenAI. This release focuses on local development. It does not provide the official app’s hosted cloud, computer-use or voice interfaces. The [App Server protocol](https://developers.openai.com/codex/app-server/) evolves. Tested with Codex CLI 0.177.4. Some features depend on experimental methods. If launch fails, check that the CLI is available in a standard Homebrew, NVM, Cargo or local user binary directory.

## Build and test

Use a Mac with recent Xcode command line tools, Node.js 22 or newer, npm and the Codex CLI.

```sh
git clone https://github.com/allthingssecurity/HarborMac.git
cd HarborMac
npm ci --ignore-scripts
npm run build
open build/Harbor.app
```

`npm test` rebuilds the app, opens a test window and checks the CLI, project files, staging, terminal, notes, comparison layout and approval UI in a temporary repository. It uses your configured CLI and shell. The additional live test below sends a short prompt to your default model and consumes account usage.

```sh
build/Harbor.app/Contents/MacOS/Harbor --smoke --live
```

Run `./release.sh` to build, test and verify the ZIP and checksum in `dist/`. Third-party license notices are bundled in `Harbor.app/Contents/Resources/ThirdPartyNotices.txt`.
