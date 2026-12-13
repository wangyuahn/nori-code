import { ErrorCodes, KimiError } from '#/errors';
import type { SessionWarning } from '@nori-code/protocol';
import type {
  ActivateSkillPayload,
  ActivatePluginCommandPayload,
  AddAdditionalDirPayload,
  AddAdditionalDirResult,
  AgentAPI,
  AttachMountedTeamMemberPayload,
  AttachMountedTeamMemberResult,
  BindMountedTeamMemberPayload,
  BeginCompactionPayload,
  CancelPayload,
  CancelDiscussPayload,
  CancelShellCommandPayload,
  CreateGoalPayload,
  CronCreateRequest,
  DetachBackgroundPayload,
  DetachMountedTeamMemberPayload,
  DetachMountedTeamMemberResult,
  EmptyPayload,
  GetBackgroundOutputPayload,
  GetBackgroundPayload,
  InjectSystemReminderPayload,
  McpServerInfo,
  McpStartupMetrics,
  ManageBackgroundPayload,
  PromptPayload,
  RunShellCommandPayload,
  ReconnectMcpServerPayload,
  RenameSessionPayload,
  RegisterToolPayload,
  SessionAPI,
  SetActiveToolsPayload,
  SetModelPayload,
  SetNoriRuntimeSettingsPayload,
  SetPermissionPayload,
  SetThinkingPayload,
  SkillSummary,
  PluginCommandDef,
  SteerPayload,
  StopBackgroundPayload,
  UndoHistoryPayload,
  ReplaceHistoryPayload,
  EditLastUserMessagePayload,
  UnregisterToolPayload,
  UpdateSessionMetadataPayload,
} from '#/rpc';
import type { PromisableMethods } from '#/utils/types';

import type { Session, SessionMeta } from '.';
import {
  promptMetadataTextFromPayload,
  promptMetadataTextFromPluginCommand,
  promptMetadataTextFromSkill,
  titleFromPromptMetadataText,
} from './prompt-metadata';

type AgentScopedPayload<T> = T & { agentId: string };

export class SessionAPIImpl implements PromisableMethods<SessionAPI> {
  constructor(protected readonly session: Session) {}

  async renameSession(payload: RenameSessionPayload): Promise<void> {
    const title = payload.title.trim();
    if (title.length === 0) {
      throw new KimiError(ErrorCodes.SESSION_TITLE_EMPTY, 'Session title cannot be empty');
    }
    this.session.metadata = {
      ...this.session.metadata,
      title,
      isCustomTitle: true,
      updatedAt: new Date().toISOString(),
    };
    await this.session.writeMetadata();
  }

  async updateSessionMetadata(payload: UpdateSessionMetadataPayload): Promise<void> {
    this.session.metadata = {
      ...this.session.metadata,
      ...payload.metadata,
      custom: payload.metadata.custom?.['reference_project'] !== undefined && this.session.options.id === 'nori-manager'
        ? { ...this.session.metadata.custom, ...payload.metadata.custom }
        : payload.metadata.custom ?? this.session.metadata.custom,
      agents: this.session.metadata.agents,
    };
    await this.session.writeMetadata();
  }

  getSessionMetadata(_payload: EmptyPayload): SessionMeta {
    return this.session.metadata;
  }

  detachMountedTeamMember(
    payload: DetachMountedTeamMemberPayload,
  ): Promise<DetachMountedTeamMemberResult> {
    return this.session.detachMountedTeamMember(payload.mountedSessionId);
  }

  attachMountedTeamMember(
    payload: AttachMountedTeamMemberPayload,
  ): Promise<AttachMountedTeamMemberResult> {
    return this.session.attachMountedTeamMember({
      mountedSessionId: payload.mountedSessionId,
      identity: payload.identity,
      teamLeaderAgentId: payload.teamLeaderAgentId,
    });
  }

  bindMountedTeamMember(payload: BindMountedTeamMemberPayload): Promise<void> {
    return this.session.bindMountedSessionId(payload.agentId, payload.mountedSessionId);
  }

  listSkills(_payload: EmptyPayload): Promise<readonly SkillSummary[]> {
    return this.session.listSkills();
  }

  listPluginCommands(_payload: EmptyPayload): readonly PluginCommandDef[] {
    return this.session.listPluginCommands();
  }

  listMcpServers(_payload: EmptyPayload): readonly McpServerInfo[] {
    return this.session.mcp.list();
  }

  async getMcpStartupMetrics(_payload: EmptyPayload): Promise<McpStartupMetrics> {
    await this.session.mcp.waitForInitialLoad();
    return { durationMs: this.session.mcp.initialLoadDurationMs() };
  }

  async reconnectMcpServer(payload: ReconnectMcpServerPayload): Promise<void> {
    await this.session.mcp.reconnect(payload.name);
  }

  generateAgentsMd(_payload: EmptyPayload): Promise<void> {
    return this.session.generateAgentsMd();
  }

  getSessionWarnings(_payload: EmptyPayload): Promise<readonly SessionWarning[]> {
    return this.session.getSessionWarnings();
  }

  addAdditionalDir(payload: AddAdditionalDirPayload): Promise<AddAdditionalDirResult> {
    return this.session.addAdditionalDir(payload.path, payload.persist);
  }

  async prompt({ agentId, ...payload }: AgentScopedPayload<PromptPayload>) {
    if (agentId === 'main') {
      await this.updatePromptMetadata(promptMetadataTextFromPayload(payload));
    }
    return (await this.getAgent(agentId)).prompt(payload);
  }

  async steer({ agentId, ...payload }: AgentScopedPayload<SteerPayload>) {
    return (await this.getAgent(agentId)).steer(payload);
  }

  async injectSystemReminder({
    agentId,
    ...payload
  }: AgentScopedPayload<InjectSystemReminderPayload>): Promise<void> {
    return (await this.getAgent(agentId)).injectSystemReminder(payload);
  }

  /**
   * Live turn/compaction phase read straight off the Agent. It is the single
   * source of truth for "is this member busy": the persisted agent-tree status
   * can lag a turn ending, and callers that trusted it treated idle members as
   * still running.
   */
  async getRuntimeState({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getRuntimeState(payload);
  }

  async runShellCommand({ agentId, ...payload }: AgentScopedPayload<RunShellCommandPayload>) {
    return (await this.getAgent(agentId)).runShellCommand(payload);
  }

  async cancelShellCommand({ agentId, ...payload }: AgentScopedPayload<CancelShellCommandPayload>) {
    return (await this.getAgent(agentId)).cancelShellCommand(payload);
  }

  async cancel({ agentId, ...payload }: AgentScopedPayload<CancelPayload>) {
    return (await this.getAgent(agentId)).cancel(payload);
  }

  async undoHistory({ agentId, ...payload }: AgentScopedPayload<UndoHistoryPayload>) {
    return (await this.getAgent(agentId)).undoHistory(payload);
  }

  async replaceHistory({ agentId, ...payload }: AgentScopedPayload<ReplaceHistoryPayload>) {
    return (await this.getAgent(agentId)).replaceHistory(payload);
  }

  async editLastUserMessage({ agentId, ...payload }: AgentScopedPayload<EditLastUserMessagePayload>) {
    return (await this.getAgent(agentId)).editLastUserMessage(payload);
  }

  async captureRewindCheckpoint({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).captureRewindCheckpoint(payload);
  }

  async discardRewindCheckpoint({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).discardRewindCheckpoint(payload);
  }

  async setModel({ agentId, ...payload }: AgentScopedPayload<SetModelPayload>) {
    return (await this.getAgent(agentId)).setModel(payload);
  }

  async setThinking({ agentId, ...payload }: AgentScopedPayload<SetThinkingPayload>) {
    return (await this.getAgent(agentId)).setThinking(payload);
  }

  async setPermission({ agentId, ...payload }: AgentScopedPayload<SetPermissionPayload>) {
    // 权限是整个会话的一个设置：在哪个智能体上改都一样，改完主智能体和所有成员
    // 一起生效。先落到目标智能体（telemetry 记在它头上），再铺开到全会话。
    const result = await (await this.getAgent(agentId)).setPermission(payload);
    this.session.applySessionPermissionMode(payload.mode);
    return result;
  }

  async setNoriRuntimeSettings({
    agentId: _agentId,
    ...payload
  }: AgentScopedPayload<SetNoriRuntimeSettingsPayload>) {
    return this.session.setNoriRuntimeSettings(payload);
  }

  getNoriRuntimeSettings(_payload: AgentScopedPayload<EmptyPayload>) {
    return this.session.getNoriRuntimeSettings();
  }

  async getModel({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getModel(payload);
  }

  async enterDiscuss({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).enterDiscuss(payload);
  }

  async cancelDiscuss({ agentId, ...payload }: AgentScopedPayload<CancelDiscussPayload>) {
    return (await this.getAgent(agentId)).cancelDiscuss(payload);
  }

  async getDiscussMode({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getDiscussMode(payload);
  }

  async beginCompaction({ agentId, ...payload }: AgentScopedPayload<BeginCompactionPayload>) {
    return (await this.getAgent(agentId)).beginCompaction(payload);
  }

  async cancelCompaction({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).cancelCompaction(payload);
  }

  async registerTool({ agentId, ...payload }: AgentScopedPayload<RegisterToolPayload>) {
    return (await this.getAgent(agentId)).registerTool(payload);
  }

  async unregisterTool({ agentId, ...payload }: AgentScopedPayload<UnregisterToolPayload>) {
    return (await this.getAgent(agentId)).unregisterTool(payload);
  }

  async setActiveTools({ agentId, ...payload }: AgentScopedPayload<SetActiveToolsPayload>) {
    return (await this.getAgent(agentId)).setActiveTools(payload);
  }

  async stopBackground({ agentId, ...payload }: AgentScopedPayload<StopBackgroundPayload>) {
    return (await this.getAgent(agentId)).stopBackground(payload);
  }

  async pauseBackground({ agentId, ...payload }: AgentScopedPayload<ManageBackgroundPayload>) {
    return (await this.getAgent(agentId)).pauseBackground(payload);
  }

  async guideBackground({ agentId, ...payload }: AgentScopedPayload<ManageBackgroundPayload>) {
    return (await this.getAgent(agentId)).guideBackground(payload);
  }

  async resumeBackground({ agentId, ...payload }: AgentScopedPayload<ManageBackgroundPayload>) {
    return (await this.getAgent(agentId)).resumeBackground(payload);
  }

  async detachBackground({ agentId, ...payload }: AgentScopedPayload<DetachBackgroundPayload>) {
    return (await this.getAgent(agentId)).detachBackground(payload);
  }

  async clearContext({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).clearContext(payload);
  }

  async activateSkill({ agentId, ...payload }: AgentScopedPayload<ActivateSkillPayload>) {
    await (await this.getAgent(agentId)).activateSkill(payload);
    if (agentId === 'main') {
      await this.updatePromptMetadata(promptMetadataTextFromSkill(payload));
    }
  }

  async activatePluginCommand({
    agentId,
    ...payload
  }: AgentScopedPayload<ActivatePluginCommandPayload>) {
    await (await this.getAgent(agentId)).activatePluginCommand(payload);
    if (agentId === 'main') {
      await this.updatePromptMetadata(promptMetadataTextFromPluginCommand(payload));
    }
  }

  async startBtw({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>): Promise<string> {
    return (await this.getAgent(agentId)).startBtw(payload);
  }

  async createGoal({ agentId, ...payload }: AgentScopedPayload<CreateGoalPayload>) {
    return (await this.getAgent(agentId)).createGoal(payload);
  }

  async getGoal({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getGoal(payload);
  }

  async pauseGoal({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).pauseGoal(payload);
  }

  async resumeGoal({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).resumeGoal(payload);
  }

  async cancelGoal({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).cancelGoal(payload);
  }

  async getBackgroundOutput({
    agentId,
    ...payload
  }: AgentScopedPayload<GetBackgroundOutputPayload>) {
    return (await this.getAgent(agentId)).getBackgroundOutput(payload);
  }

  async getContext({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getContext(payload);
  }

  async getConfig({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getConfig(payload);
  }

  async getPermission({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getPermission(payload);
  }

  async getUsage({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getUsage(payload);
  }

  async getTools({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).getTools(payload);
  }

  async getBackground({ agentId, ...payload }: AgentScopedPayload<GetBackgroundPayload>) {
    return (await this.getAgent(agentId)).getBackground(payload);
  }

  async listCron({ agentId, ...payload }: AgentScopedPayload<EmptyPayload>) {
    return (await this.getAgent(agentId)).listCron(payload);
  }

  async createCron({ agentId, ...payload }: AgentScopedPayload<CronCreateRequest>) {
    return (await this.getAgent(agentId)).createCron(payload);
  }

  async deleteCron({ agentId, ...payload }: AgentScopedPayload<{ readonly id: string }>) {
    return (await this.getAgent(agentId)).deleteCron(payload);
  }

  private async getAgent(agentId: string): Promise<PromisableMethods<AgentAPI>> {
    const agent = await this.session.ensureAgentResumed(agentId);
    return agent.rpcMethods;
  }

  private async updatePromptMetadata(lastPrompt: string | undefined): Promise<void> {
    if (lastPrompt === undefined) return;

    const title = shouldUpdateEasyTitle(this.session.metadata)
      ? titleFromPromptMetadataText(lastPrompt)
      : undefined;
    const now = new Date().toISOString();
    const nextMetadata = {
      ...this.session.metadata,
      lastPrompt,
      updatedAt: now,
    };
    if (title !== undefined) {
      nextMetadata.title = title;
      nextMetadata.isCustomTitle = false;
    }

    this.session.metadata = nextMetadata;
    await this.session.writeMetadata();
    await this.session.rpc.emitEvent({
      type: 'session.meta.updated',
      agentId: 'main',
      title,
      patch: {
        title,
        isCustomTitle: title === undefined ? undefined : false,
        lastPrompt,
      },
    });
  }
}

export function shouldUpdateEasyTitle(metadata: SessionMeta): boolean {
  const custom = metadata.custom as Record<string, unknown> | undefined;
  if (
    (metadata as SessionMeta & { nori_smart_title?: unknown }).nori_smart_title === true ||
    custom?.['nori_smart_title'] === true
  ) {
    return false;
  }
  if (hasCustomTitle(metadata)) return false;
  return isUntitled(metadata.title);
}

function isUntitled(title: unknown): boolean {
  return typeof title !== 'string' || title.trim().length === 0 || title === 'New Session';
}

function hasCustomTitle(metadata: SessionMeta): boolean {
  if (metadata.isCustomTitle) return true;
  return typeof (metadata as SessionMeta & { customTitle?: unknown }).customTitle === 'string';
}
