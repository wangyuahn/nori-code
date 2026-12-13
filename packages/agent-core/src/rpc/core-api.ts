import type { AgentConfigData } from '#/agent/config';
import type { AgentContextData, SpeakerOrigin } from '#/agent/context';
import type { BackgroundTaskInfo } from '#/agent/background';
import type {
  GoalBudgetLimits,
  GoalBudgetReport,
  GoalChange,
  GoalChangeStats,
  GoalSnapshot,
  GoalStatus,
  GoalToolResult,
} from '#/agent/goal';
import type { PermissionData, PermissionMode } from '#/agent/permission';
import type { ToolInfo } from '#/agent/tool';
import type { CronCreateRequest, CronTaskDetails } from '#/tools/cron/types';
import type { KimiConfig, KimiConfigPatch, McpServerConfig } from '#/config';
import type { ExperimentalFeatureState } from '#/flags';
import type { ResumeSessionResult } from '#/rpc/resumed';
import type { SessionMeta } from '#/session';
import type { ContentPart } from '@nori-code/kosong';
import type { SessionWarning } from '@nori-code/protocol';

import type { PluginCommandDef, PluginInfo, PluginSummary, ReloadSummary } from '#/plugin';
import type { UsageStatus } from './events';
import type { WithAgentId, WithSessionId } from './types';

export type { PluginCommandDef } from '#/plugin';

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { readonly [key: string]: JsonValue };
export type JsonObject = { readonly [key: string]: JsonValue };

export type Unsubscribe = () => void;

export type { KimiConfig, KimiConfigPatch };
export type { CronCreateRequest, CronTaskDetails } from '#/tools/cron/types';

export type TextPromptPart = Extract<ContentPart, { type: 'text' }>;
export type PromptPart = Extract<ContentPart, { type: 'text' | 'image_url' | 'video_url' }>;

export type PromptInput = readonly PromptPart[];

export type EmptyPayload = {};
export type SessionMetadataPatch = Partial<Omit<SessionMeta, 'agents'>>;

export interface ClientTelemetryInfo {
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly version?: string | undefined;
  readonly uiMode?: string | undefined;
}

export interface CreateSessionPayload {
  readonly id?: string | undefined;
  readonly workDir: string;
  readonly model?: string | undefined;
  readonly thinking?: string | undefined;
  readonly permission?: PermissionMode | undefined;
  readonly discussMode?: boolean | undefined;
  readonly metadata?: JsonObject | undefined;
  readonly mcpServers?: Readonly<Record<string, McpServerConfig>>;
  readonly additionalDirs?: readonly string[];
  readonly client?: ClientTelemetryInfo | undefined;
}

export interface CloseSessionPayload {
  readonly sessionId: string;
}

export interface ArchiveSessionPayload {
  readonly sessionId: string;
}

export interface DeleteSessionPayload {
  readonly sessionId: string;
}

export interface ResumeSessionPayload {
  readonly sessionId: string;
  readonly mcpServers?: Readonly<Record<string, McpServerConfig>>;
  readonly additionalDirs?: readonly string[];
}

export interface ReloadSessionPayload {
  readonly sessionId: string;
  /**
   * When true, append a fresh `<plugin_session_start>` system reminder to the
   * main agent after the session is reloaded, reflecting the currently enabled
   * plugins. Used by the explicit `/reload` command so the model sees plugin
   * changes without starting a new session. Defaults to false.
   */
  readonly forcePluginSessionStartReminder?: boolean;
}

export interface ForkSessionPayload {
  readonly sessionId: string;
  readonly id?: string;
  readonly title?: string;
  readonly metadata?: JsonObject;
}

export interface ShellEnvironment {
  readonly term?: string | undefined;
  readonly termProgram?: string | undefined;
  readonly termProgramVersion?: string | undefined;
  readonly multiplexer?: string | undefined;
  readonly shell?: string | undefined;
}

export interface ExportSessionPayload {
  readonly sessionId: string;
  readonly outputPath?: string | undefined;
  /**
   * When true, the active global diagnostic log (`$NORI_CODE_HOME/logs/nori-code.log`)
   * is copied into the zip at `logs/global/nori-code.log`. Off by default to
   * avoid bundling events from concurrent sessions / other projects.
   */
  readonly includeGlobalLog?: boolean | undefined;
  /** Host version to record in the export manifest. */
  readonly version: string;
  /** How the CLI was installed (e.g. 'npm-global', 'native'). */
  readonly installSource?: string | undefined;
  readonly shellEnv?: ShellEnvironment | undefined;
}

export interface ExportSessionManifest {
  readonly sessionId: string;
  readonly exportedAt: string;
  readonly kimiCodeVersion: string;
  readonly wireProtocolVersion: string;
  readonly os: string;
  readonly nodejsVersion: string;
  readonly sessionFirstActivity?: string | undefined;
  readonly sessionLastActivity?: string | undefined;
  readonly title?: string | undefined;
  readonly workspaceDir?: string | undefined;
  /** zip-relative path to the session diagnostic log when present. */
  readonly sessionLogPath?: string | undefined;
  /** zip-relative path to the bundled global diagnostic log (only when --include-global-log). */
  readonly globalLogPath?: string | undefined;
  /** How the CLI was installed (e.g. 'npm-global', 'native'). */
  readonly installSource?: string | undefined;
  readonly shellEnv?: ShellEnvironment | undefined;
}

export interface ExportSessionResult {
  readonly zipPath: string;
  readonly entries: readonly string[];
  readonly sessionDir: string;
  readonly manifest: ExportSessionManifest;
}

export interface ListSessionsPayload {
  readonly workDir?: string;
  readonly sessionId?: string;
  readonly includeArchive?: boolean;
}

export interface SessionGraphEdgeSummary {
  readonly childSessionId: string;
  readonly parentSessionId: string;
}

export interface SessionGraphSummary {
  readonly nodes: readonly SessionSummary[];
  readonly edges: readonly SessionGraphEdgeSummary[];
}

export interface MountSessionPayload {
  readonly sessionId: string;
  readonly parentSessionId: string;
  readonly role?: string;
  readonly mandate?: string;
  readonly name?: string;
}

export interface UnmountSessionPayload {
  readonly sessionId: string;
}

export interface CoreInfo {
  readonly version: string;
}

export interface SessionSummary {
  readonly id: string;
  readonly title?: string | undefined;
  readonly lastPrompt?: string;
  readonly workDir: string;
  readonly sessionDir: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly archived?: boolean | undefined;
  readonly metadata?: JsonObject | undefined;
  readonly additionalDirs?: readonly string[];
  readonly usage?: UsageStatus | undefined;
  readonly usageByDay?: Readonly<Record<string, Readonly<Record<string, NonNullable<UsageStatus['total']>>>> > | undefined;
  readonly messageCount?: number | undefined;
  readonly model?: string | undefined;
}

export interface PromptPayload {
  readonly input: readonly ContentPart[];
  readonly goalIntake?: boolean;
  /** Server-assigned model-facing source identity for this input. */
  readonly speaker?: SpeakerOrigin;
}

export type PromptStartResult =
  | { readonly status: 'started'; readonly turnId: number }
  | { readonly status: 'deferred' }
  | { readonly status: 'busy'; readonly activeTurnId: number };

/** Live execution state read directly from the target Agent. */
export interface AgentRuntimeState {
  readonly phase: 'idle' | 'restoring' | 'compacting' | 'running';
  readonly turnId?: number;
}
export interface RunShellCommandPayload {
  readonly command: string;
  /**
   * TUI-generated correlation id echoed back on every `shell.output` live event
   * so the client can route chunks to the matching entry and drop stale events
   * from a prior run. Optional for callers that don't stream.
   */
  readonly commandId?: string;
}
export interface ShellCommandResult {
  readonly stdout: string;
  readonly stderr: string;
  /** True when the command failed (non-zero exit / timeout / killed) — used by
   *  the TUI to render stderr in red only for actual failures, not warnings. */
  readonly isError?: boolean;
  /** True when the command was detached to the background (ctrl+b) instead of
   *  completing in the foreground. The TUI uses this to skip the normal final
   *  render (the backgrounding path owns the UI + model notification). */
  readonly backgrounded?: boolean;
}
export interface CancelShellCommandPayload {
  readonly commandId: string;
}
export interface SteerPayload {
  readonly input: readonly ContentPart[];
  readonly goalIntake?: boolean;
  readonly speaker?: SpeakerOrigin;
}
export interface CancelPayload {
  readonly turnId?: number;
}
export interface SetThinkingPayload {
  readonly effort: string;
}
export interface SetPermissionPayload {
  readonly mode: PermissionMode;
}
export interface NoriRuntimeSettings {
  readonly coderWriteEnabled: boolean;
  readonly toolsReadonly: boolean;
}
export interface SetNoriRuntimeSettingsPayload {
  readonly coderWriteEnabled?: boolean;
  readonly toolsReadonly?: boolean;
}
export interface SetModelPayload {
  readonly model: string;
}
export interface SetModelResult {
  readonly model: string;
  readonly providerName?: string | undefined;
}
export interface CancelDiscussPayload {
  readonly id?: string;
}
export interface BeginCompactionPayload {
  readonly instruction?: string;
}
export interface UndoHistoryPayload {
  readonly count: number;
}
export interface ReplaceHistoryPayload {
  readonly messages: readonly import('#/agent/context').ContextMessage[];
}
export interface EditLastUserMessagePayload {
  readonly text: string;
  readonly expectedHistory: readonly import('#/agent/context').ContextMessage[];
}
export interface RegisterToolPayload {
  readonly name: string;
  readonly description: string;
  readonly parameters: Record<string, unknown>;
}
export interface UnregisterToolPayload {
  readonly name: string;
}
export interface SetActiveToolsPayload {
  readonly names: readonly string[];
}
export interface StopBackgroundPayload {
  readonly taskId: string;
  /** Free-form human-readable reason persisted with the task record. */
  readonly reason?: string;
}
export interface ManageBackgroundPayload {
  readonly taskId: string;
  readonly guidance?: string;
}
export interface DetachBackgroundPayload {
  readonly taskId: string;
}
export interface GetBackgroundOutputPayload {
  readonly taskId: string;
  readonly tail?: number;
}
export interface GetBackgroundPayload {
  /**
   * When omitted, returns all tasks (including terminal/lost). Pass
   * `true` to filter down to active-only — useful for model-facing
   * surfaces. UI/TUI consumers should leave it undefined.
   */
  readonly activeOnly?: boolean;
  /** Caps the number of tasks returned. When omitted, returns all matching tasks. */
  readonly limit?: number;
}
export interface SkillSummary {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly source: 'builtin' | 'user' | 'extra' | 'project';
  readonly type?: string | undefined;
  readonly disableModelInvocation?: boolean | undefined;
  readonly isSubSkill?: boolean | undefined;
}

export interface ActivateSkillPayload {
  readonly name: string;
  readonly args?: string | undefined;
}

export interface ActivatePluginCommandPayload {
  readonly pluginId: string;
  readonly commandName: string;
  readonly args?: string | undefined;
}

export interface McpServerInfo {
  readonly name: string;
  readonly transport: 'stdio' | 'http' | 'sse';
  readonly status: 'pending' | 'connected' | 'failed' | 'disabled' | 'needs-auth';
  readonly toolCount: number;
  readonly error?: string;
}

export interface McpStartupMetrics {
  readonly durationMs: number;
}

export interface ReconnectMcpServerPayload {
  readonly name: string;
}

export interface InstallPluginPayload {
  readonly source: string;
}

export interface SetPluginEnabledPayload {
  readonly id: string;
  readonly enabled: boolean;
}

export interface SetPluginMcpServerEnabledPayload {
  readonly id: string;
  readonly server: string;
  readonly enabled: boolean;
}

export interface RemovePluginPayload {
  readonly id: string;
}

export interface GetPluginInfoPayload {
  readonly id: string;
}

export type ReloadPluginsResult = ReloadSummary;
export type { PluginSummary, PluginInfo };

export interface AddAdditionalDirPayload {
  readonly path: string;
  readonly persist: boolean;
}

export interface AddAdditionalDirResult {
  readonly additionalDirs: readonly string[];
  readonly projectRoot: string;
  readonly configPath: string;
  readonly persisted: boolean;
}

export interface RenameSessionPayload {
  readonly title: string;
}

export interface UpdateSessionMetadataPayload {
  readonly metadata: SessionMetadataPatch;
}

// Goal lifecycle payloads and re-exported goal value types. These describe the
// deterministic user/SDK control surface; the goal's terminal status is decided
// by the model via the UpdateGoal tool (or the goal driver on budget/error),
// not set through this API.
export type {
  GoalBudgetLimits,
  GoalBudgetReport,
  GoalChange,
  GoalChangeStats,
  GoalSnapshot,
  GoalStatus,
  GoalToolResult,
};

export interface CreateGoalPayload {
  readonly objective: string;
  readonly replace?: boolean;
}

export interface GetKimiConfigPayload {
  readonly reload?: boolean;
}

export interface ConfigDiagnostics {
  /** Warnings from the most recent config.toml load attempt; empty when the config is fully valid. */
  readonly warnings: readonly string[];
}

export type SetKimiConfigPayload = KimiConfigPatch;

export interface RemoveKimiProviderPayload {
  readonly providerId: string;
}

export interface AgentAPI {
  prompt: (payload: PromptPayload) => PromptStartResult;
  getRuntimeState: (payload: EmptyPayload) => AgentRuntimeState;
  runShellCommand: (payload: RunShellCommandPayload) => Promise<ShellCommandResult>;
  cancelShellCommand: (payload: CancelShellCommandPayload) => void;
  steer: (payload: SteerPayload) => void;
  cancel: (payload: CancelPayload) => void;
  undoHistory: (payload: UndoHistoryPayload) => void;
  replaceHistory: (payload: ReplaceHistoryPayload) => void;
  editLastUserMessage: (payload: EditLastUserMessagePayload) => void;
  captureRewindCheckpoint: (payload: EmptyPayload) => void;
  discardRewindCheckpoint: (payload: EmptyPayload) => void;
  setThinking: (payload: SetThinkingPayload) => void;
  setPermission: (payload: SetPermissionPayload) => void;
  setNoriRuntimeSettings: (payload: SetNoriRuntimeSettingsPayload) => NoriRuntimeSettings;
  getNoriRuntimeSettings: (payload: EmptyPayload) => NoriRuntimeSettings;
  setModel: (payload: SetModelPayload) => SetModelResult;
  getModel: (payload: EmptyPayload) => string;
  enterDiscuss: (payload: EmptyPayload) => void;
  cancelDiscuss: (payload: CancelDiscussPayload) => void;
  getDiscussMode: (payload: EmptyPayload) => boolean;
  beginCompaction: (payload: BeginCompactionPayload) => void;
  cancelCompaction: (payload: EmptyPayload) => void;
  registerTool: (payload: RegisterToolPayload) => void;
  unregisterTool: (payload: UnregisterToolPayload) => void;
  setActiveTools: (payload: SetActiveToolsPayload) => void;
  stopBackground: (payload: StopBackgroundPayload) => void;
  pauseBackground: (payload: ManageBackgroundPayload) => Promise<BackgroundTaskInfo | undefined>;
  guideBackground: (payload: ManageBackgroundPayload) => Promise<BackgroundTaskInfo | undefined>;
  resumeBackground: (payload: ManageBackgroundPayload) => Promise<BackgroundTaskInfo | undefined>;
  detachBackground: (payload: DetachBackgroundPayload) => BackgroundTaskInfo | undefined;
  clearContext: (payload: EmptyPayload) => void;
  activateSkill: (payload: ActivateSkillPayload) => void;
  activatePluginCommand: (payload: ActivatePluginCommandPayload) => void;
  startBtw: (payload: EmptyPayload) => string;
  createGoal: (payload: CreateGoalPayload) => GoalSnapshot;
  getGoal: (payload: EmptyPayload) => GoalToolResult;
  pauseGoal: (payload: EmptyPayload) => GoalSnapshot;
  resumeGoal: (payload: EmptyPayload) => GoalSnapshot;
  cancelGoal: (payload: EmptyPayload) => GoalSnapshot;
  getBackgroundOutput: (payload: GetBackgroundOutputPayload) => string;
  getContext: (payload: EmptyPayload) => AgentContextData;
  getConfig: (payload: EmptyPayload) => AgentConfigData;
  getPermission: (payload: EmptyPayload) => PermissionData;
  getUsage: (payload: EmptyPayload) => UsageStatus;
  getTools: (payload: EmptyPayload) => readonly ToolInfo[];
  getBackground: (payload: GetBackgroundPayload) => readonly BackgroundTaskInfo[];
  listCron: (payload: EmptyPayload) => readonly CronTaskDetails[];
  createCron: (payload: CronCreateRequest) => CronTaskDetails;
  deleteCron: (payload: { readonly id: string }) => { readonly deleted: true };
  /**
   * Append a durable system-reminder into the agent context (mount-change
   * notices, identity updates). Does not start a turn.
   */
  injectSystemReminder: (payload: InjectSystemReminderPayload) => void;
}

export interface InjectSystemReminderPayload {
  readonly content: string;
  readonly variant?: string;
}

export interface DetachMountedTeamMemberPayload {
  readonly mountedSessionId: string;
}

export interface DetachMountedTeamMemberResult {
  readonly detachedAgentIds: readonly string[];
}

export interface AttachMountedTeamMemberPayload {
  readonly mountedSessionId: string;
  readonly identity: {
    readonly name: string;
    readonly role: string;
    readonly mandate: string;
  };
  readonly teamLeaderAgentId?: string;
}

export interface AttachMountedTeamMemberResult {
  readonly agentId: string;
}

export interface BindMountedTeamMemberPayload {
  readonly agentId: string;
  readonly mountedSessionId: string;
}

export interface UpdateSessionIdentityPayload {
  readonly sessionId: string;
  readonly name?: string;
  readonly role?: string;
  readonly mandate?: string;
  readonly tags?: readonly string[];
}

export interface FillChildIdentityPayload {
  readonly sessionId: string;
  readonly brief: string;
}

export interface DropShadowTeamMemberPayload {
  readonly sessionId: string;
  readonly agentId: string;
  readonly childSessionId: string;
}

type AgentAPIWithId = WithAgentId<AgentAPI>;

export interface SessionAPI extends AgentAPIWithId {
  renameSession: (payload: RenameSessionPayload) => void;
  updateSessionMetadata: (payload: UpdateSessionMetadataPayload) => void;
  getSessionMetadata: (payload: EmptyPayload) => SessionMeta;
  listSkills: (payload: EmptyPayload) => readonly SkillSummary[];
  listPluginCommands: (payload: EmptyPayload) => readonly PluginCommandDef[];
  listMcpServers: (payload: EmptyPayload) => readonly McpServerInfo[];
  getMcpStartupMetrics: (payload: EmptyPayload) => McpStartupMetrics;
  reconnectMcpServer: (payload: ReconnectMcpServerPayload) => void;
  generateAgentsMd: (payload: EmptyPayload) => void;
  getSessionWarnings: (payload: EmptyPayload) => readonly SessionWarning[];
  addAdditionalDir: (payload: AddAdditionalDirPayload) => AddAdditionalDirResult;
  /**
   * Remove leftover parent-session team shadows for a mounted child session id.
   * Used when the map/API changes mount edges (mount authority).
   */
  detachMountedTeamMember: (
    payload: DetachMountedTeamMemberPayload,
  ) => DetachMountedTeamMemberResult;
  /**
   * Legacy: attach a parent-session team shadow for a mounted child.
   * Product hiring uses createMountedChild. Kept for migration tests.
   */
  attachMountedTeamMember: (
    payload: AttachMountedTeamMemberPayload,
  ) => AttachMountedTeamMemberResult;
  /** Point an existing team agent at a child session (ghost → real session). */
  bindMountedTeamMember: (
    payload: BindMountedTeamMemberPayload,
  ) => void;
}

type SessionAPIWithId = WithSessionId<SessionAPI>;

export interface CoreAPI extends SessionAPIWithId {
  getCoreInfo: (payload: EmptyPayload) => CoreInfo;
  getExperimentalFeatures: (payload: EmptyPayload) => readonly ExperimentalFeatureState[];
  getKimiConfig: (payload: GetKimiConfigPayload) => KimiConfig;
  getConfigDiagnostics: (payload: EmptyPayload) => ConfigDiagnostics;
  setKimiConfig: (payload: SetKimiConfigPayload) => KimiConfig;
  removeKimiProvider: (payload: RemoveKimiProviderPayload) => KimiConfig;
  createSession: (payload: CreateSessionPayload) => SessionSummary;
  ensureManagerSession: (payload: EmptyPayload) => SessionSummary;
  closeSession: (payload: CloseSessionPayload) => void;
  archiveSession: (payload: ArchiveSessionPayload) => void;
  deleteSession: (payload: DeleteSessionPayload) => void;
  resumeSession: (payload: ResumeSessionPayload) => ResumeSessionResult;
  reloadSession: (payload: ReloadSessionPayload) => ResumeSessionResult;
  forkSession: (payload: ForkSessionPayload) => ResumeSessionResult;
  listSessions: (payload: ListSessionsPayload) => readonly SessionSummary[];
  /** Session mount forest for the conversation map (nodes + parent edges). */
  getSessionGraph: (payload: ListSessionsPayload) => SessionGraphSummary;
  /** Mount `sessionId` under `parentSessionId` (single-parent tree). */
  mountSession: (payload: MountSessionPayload) => SessionSummary;
  /** Move an already-mounted session to a new parent (or update role/mandate). */
  remountSession: (payload: MountSessionPayload) => SessionSummary;
  /** Promote a mounted session to top-level. */
  unmountSession: (payload: UnmountSessionPayload) => SessionSummary;
  /** Update name / role / mandate / tags; injects a reminder and does not prompt. */
  updateSessionIdentity: (payload: UpdateSessionIdentityPayload) => SessionSummary;
  /** Ask the parent session to fill a child identity from a brief. */
  fillChildIdentity: (payload: FillChildIdentityPayload) => {
    readonly title: string;
    readonly role: string;
    readonly mandate: string;
  };
  /** Copy a leftover team-agent transcript into its child session, then detach the shadow. */
  dropShadowTeamMember: (payload: DropShadowTeamMemberPayload) => void;
  exportSession: (payload: ExportSessionPayload) => ExportSessionResult;
  listPlugins: (payload: EmptyPayload) => readonly PluginSummary[];
  installPlugin: (payload: InstallPluginPayload) => PluginSummary;
  setPluginEnabled: (payload: SetPluginEnabledPayload) => void;
  setPluginMcpServerEnabled: (payload: SetPluginMcpServerEnabledPayload) => void;
  removePlugin: (payload: RemovePluginPayload) => void;
  reloadPlugins: (payload: EmptyPayload) => ReloadPluginsResult;
  getPluginInfo: (payload: GetPluginInfoPayload) => PluginInfo;
}
