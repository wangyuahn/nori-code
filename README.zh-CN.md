# Nori Code / Nori Work
# 此项目已废弃，请转到https://github.com/wangyuahn/nori

Nori 是一个从 [Kimi Code CLI](https://github.com/MoonshotAI/kimi-code)（MIT）fork 出来的编程 Agent 工作区。Nori Code 是终端 CLI/TUI；Nori Work 是 Web 和 Electron 工作区。Nori Work 以一个固定的 **Manager 主会话**为入口：用户告诉 Manager 要做什么，由它创建或恢复任务会话并跟进进展。

[English](README.md)

![Nori Work 对话工作区](docs/images/nori-work-overview.png)

> [!NOTE]
> Nori 的主要工作流是 Manager 派发和管理任务。旧的部门式 Discuss、TeamChat 和团队地图功能已弃用并默认关闭，不是正常完成任务的前置步骤。

## Manager 管理任务，任务会话完成工作

Manager 是 Nori Work 中固定存在的主会话。用户在这里提出需求，Manager 根据情况创建新任务会话或恢复已有会话，设置任务所在的项目目录和可持续维护的任务描述，再根据任务进展决定后续处理。Manager 主要负责派发和监督，不需要亲自检查每个实现细节。

具体工作由任务会话中的 Agent 完成：读取和修改任务项目中的文件、运行工具和测试，再将结果交回 Manager。Manager 收到的是任务结束摘要胶囊或中断/失败信息，而不是任务会话里的整段实现过程。用户仍可以直接打开和控制任何任务会话。

Manager 设置中的参考项目只是给 Manager 的参考，不是权限边界，也不会强制任务会话使用该目录。每个任务会话的实际工作目录由 Manager 为该任务设置。

默认不依赖 Agent 之间反复讨论来推进工作。以前的团队协作功能为了兼容和后续恢复仍保留在代码中，但标记为弃用且默认关闭。任务 Agent 可以在确有需要时使用 Team 能力；这不是默认工作模式。

## 会话与工具

- Nori Work 启动后进入固定的 Manager 主会话。任务会话可从活动工具或会话控件中打开。
- 每个任务会话都有可编辑的任务描述，Manager 可以随着工作进展更新它，让目标和当前状态紧贴任务会话。
- 活动、项目文件目录、文件预览、代码更改、Git、浏览器、LSP 和终端使用同一套工具面板。活动可以像其他工具一样重复开多个标签。
- 项目目录浏览和已有文件预览、代码工具继续保留；文件目录与活动放在共享工具面板中。

## Memory 与上下文

Memory 使用普通 Markdown 文件，不再依赖独立的 Nori Memory 数据库或图谱界面：

- 项目局部 Memory：`<project>/.nori/MEMORY/`
- 共享 Memory：`<Nori home>/MEMORY/`
- Manager 专属 Memory：`<Nori home>/MANAGER'S MEMORY/`

每个 Memory 目录通过 `INDEX.md` 维护目录和内容简介。Agent 使用普通文件工具搜索、读取和编辑这些文件。任务局部 Memory 位于任务实际项目中；共享和 Manager Memory 位于 Nori 全局目录。移除旧 Memory 工具和界面不会自动删除已有 Markdown 文件。

## 产品形态

| | Nori Code | Nori Work |
|---|---|---|
| 是什么 | 终端 CLI / TUI | Web 与 Electron 编程工作区 |
| 适合谁 | 终端优先的工作流 | 通过 Manager 管理多个任务会话，并在同一工作区处理对话和项目文件 |
| 启动 | `nori` | `nori web` 或独立桌面安装包（见 [Releases](https://github.com/wangyuahn/nori-code/releases)） |

TUI 和 Nori Work 可以访问同一批会话。不要同时在两个客户端里编辑**同一个会话**，否则 transcript 和会话元数据可能发生竞态。

Nori 还包含从上游继承的 MCP、Agent Skills、Hooks、Plugins、Provider 配置、Cron、浏览器和工具权限审批等能力；成熟度因功能而异。

## 快速开始

```sh
npm install -g nori-code

# 交互式 TUI
nori

# 单次 prompt
nori -p "完成这个任务"

# 本地 Web 工作区
nori web
```

需要 Node.js `>=24.15.0`（仓库 `engines`；`.npmrc` 开启 `engine-strict`）。在 TUI 中使用 `/login` 或 `/provider` 配置模型，也可以在 Nori Work 设置中配置。

Nori Work 桌面安装包发布在 [GitHub Releases](https://github.com/wangyuahn/nori-code/releases)。

### 从源码运行

```sh
git clone https://github.com/wangyuahn/nori-code.git
cd nori-code
corepack enable
pnpm install

pnpm dev:cli       # 终端 TUI
pnpm dev:web       # Web UI
pnpm dev:desktop   # Electron 桌面端
```

## 代码包

| 包 | 职责 |
|----|------|
| `apps/nori-code` | CLI/TUI 入口和本地服务 |
| `apps/nori-web` | Web UI（桌面端也会加载） |
| `apps/nori-desktop` | Electron 桌面外壳 |
| `packages/agent-core` | Agent、Manager/任务会话、上下文、工具与运行时 |
| `packages/server` | REST / WebSocket API（`/api/v1`） |
| `packages/kosong` | 模型 / Provider 抽象 |
| `packages/kaos` | 文件、进程和环境抽象 |
| `packages/node-sdk` | 公开 TypeScript SDK |
| `packages/oauth` | 认证与 Provider 注册 |

## 开发

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm check:brand
```

修改代码后优先运行受影响包的定向检查。仓库仍有部分继承的 TUI 测试需要维护，因此定向测试通过不代表整个 monorepo 测试套件全绿。

## 协议

MIT。基于 [Kimi Code CLI](https://github.com/MoonshotAI/kimi-code)（MIT）fork，并在共享协议需要的范围内保留上游兼容。
