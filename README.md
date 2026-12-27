# Nori Code / Nori Work
# This project has been abandoned, please go to https://github.com/wangyuahn/nori
Nori is a coding-agent workspace forked from [Kimi Code CLI](https://github.com/MoonshotAI/kimi-code) (MIT). Nori Code is the terminal CLI/TUI; Nori Work is the web and Electron workspace. Nori Work is organized around a permanent **Manager** conversation that delegates work to durable task conversations and follows their progress.

[中文说明](README.zh-CN.md)

![Nori Work conversation workspace](docs/images/nori-work-overview.png)

> [!NOTE]
> Nori's primary workflow is Manager-led task delegation. The former department-wide Discuss, TeamChat, and visual team map workflows are deprecated and disabled by default; they are not required for normal task execution.

## Manager-led workflow

The Manager is a permanent conversation in Nori Work. Tell it what you want done; it can create a task conversation, resume an existing one, set its project directory and task description, and supervise the work through completion. The Manager receives concise completion capsules or interruption/failure information rather than browsing the task conversation's full implementation transcript.

Task conversations are the coding agents: they inspect and edit their assigned project, run tools and tests, and report results to the Manager. The user can still open and directly control any task conversation. The Manager's selected reference project is guidance for the Manager, not a permission boundary or a forced working directory; each task uses the project directory assigned to that task.

Normal work does not depend on agents discussing with one another. The previous department collaboration features remain in the codebase for compatibility and recovery, but are marked deprecated and are off by default. A task agent may delegate to a team when useful; that is optional, not the default harness.

## Sessions, activity, and project tools

- Nori Work opens on the permanent Manager conversation. Task conversations can be opened from the Manager's Activity tool or from the session controls.
- Activity, project directory, file preview, changes, Git, browser, LSP, and terminal use the shared inspector/tool panel. The Activity tool can be opened in multiple tabs like other tools.
- Each task conversation has an editable task description that the Manager can update to keep instructions and current intent close to the work.
- Task results are summarized into message capsules for Manager review. Normal completion and unexpected interruption are both surfaced so the Manager can decide what to do next.
- File preview and the existing project tools remain available alongside the project directory browser.

## Memory and context

Memory is stored as ordinary Markdown files rather than a separate Nori memory database or graph UI:

- Project-local memory: `<project>/.nori/MEMORY/`
- Shared memory: `<Nori home>/MEMORY/`
- Manager memory: `<Nori home>/MANAGER'S MEMORY/`

Each memory directory has an `INDEX.md` describing its contents. Agents use their normal filesystem tools to search, read, create, and edit these files. Task-local memory belongs to the task's actual project; shared and Manager memory live under the Nori home directory. Existing Markdown files are not automatically deleted when the old vault UI and memory tools are removed.

## Products

| | Nori Code | Nori Work |
|---|---|---|
| What | Terminal CLI/TUI | Web and Electron coding workspace |
| Best for | Terminal-first workflows | Manager-led work, task conversations, files, browser, and terminal |
| Start | `nori` | Standalone installer ([Releases](https://github.com/wangyuahn/nori-code/releases)) or `nori web` |

The TUI and Nori Work can access the same sessions. Do not edit the same session in both clients at once; concurrent transcript and session metadata changes can race.

## Quick start

```sh
npm install -g nori-code

# Interactive TUI
nori

# One-shot prompt
nori -p "your task"

# Local web workspace
nori web
```

Requires Node.js `>=24.15.0` (root `engines`; `.npmrc` enables `engine-strict`). Configure a model/provider with `/login` or `/provider` in the TUI, or through Nori Work settings.

Nori Work desktop installers are published on [GitHub Releases](https://github.com/wangyuahn/nori-code/releases).

### From source

```sh
git clone https://github.com/wangyuahn/nori-code.git
cd nori-code
corepack enable
pnpm install

pnpm dev:cli       # Terminal TUI
pnpm dev:web       # Web UI
pnpm dev:desktop   # Electron desktop
```

## Packages

| Package | Role |
|---------|------|
| `apps/nori-code` | CLI/TUI entry point and local server |
| `apps/nori-web` | Web UI (also loaded by desktop) |
| `apps/nori-desktop` | Electron desktop shell |
| `packages/agent-core` | Agents, Manager/task sessions, context, tools, and runtime |
| `packages/server` | REST/WebSocket API (`/api/v1`) |
| `packages/kosong` | Model/provider abstraction |
| `packages/kaos` | File, process, and environment abstractions |
| `packages/node-sdk` | Public TypeScript SDK |
| `packages/oauth` | Authentication and provider registry |

Nori also retains upstream-derived MCP, Skills, Hooks, Plugins, provider configuration, Cron, browser, and tool-approval features. Their maturity varies; see the relevant package documentation before relying on them in production.

## Development

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm check:brand
```

Run focused tests for the packages you change. Some inherited TUI tests still need maintenance; a successful focused check does not imply the complete monorepo suite is green.

## License

MIT. Forked from [Kimi Code CLI](https://github.com/MoonshotAI/kimi-code) (MIT), with upstream compatibility retained where shared protocol surfaces require it.
