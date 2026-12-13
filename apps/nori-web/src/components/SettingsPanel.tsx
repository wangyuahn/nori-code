import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useI18n, type Locale } from '../i18n';
import {
  DEFAULT_ACCENT,
  applyCapsules, capsuleDefaults, loadCapsules,
  applyThemeColor,
  applyThemeMode,
  applyUiScale,
  isHexColor,
  loadThemeColor,
  loadThemeMode,
  loadUiScale,
  type ThemeMode,
  type UiScale,
} from '../theme';
import { Icon } from './Icon';
import { loadRewindLimit, MAX_REWIND_LIMIT, saveRewindLimit } from '../rewindPreferences';
import { loadSoundPreferences, playNotificationSound, saveSoundPreferences } from '../notificationSounds';

export function SettingsPanel() {
  const [colors, setColors] = useState(loadCapsules);
  const updateColors = (value: typeof colors) => { setColors(value); applyCapsules(value); };
  const { locale, setLocale, tr } = useI18n();
  const [permissionMode, setPermissionMode] = useState('auto');
  const [discussMode, setDiscussMode] = useState(false);
  const [legacyCollaboration, setLegacyCollaboration] = useState(false);
  const [autoUpdate, setAutoUpdate] = useState(false);
  const [themeColor, setThemeColor] = useState(loadThemeColor);
  const [theme, setTheme] = useState<ThemeMode>(loadThemeMode);
  const [uiScale, setUiScale] = useState<UiScale>(loadUiScale);
  const [rewindLimit, setRewindLimit] = useState(loadRewindLimit);
  const [soundPreferences, setSoundPreferences] = useState(loadSoundPreferences);
  const [maxStepsPerTurn, setMaxStepsPerTurn] = useState(0);
  const [goalMaxTurns, setGoalMaxTurns] = useState(0);
  const [goalBackgroundIdleMinutes, setGoalBackgroundIdleMinutes] = useState(5);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const config = await api.getConfig();
      if (typeof config.default_permission_mode === 'string') setPermissionMode(config.default_permission_mode);
      if (typeof config.default_discuss_mode === 'boolean') setDiscussMode(config.default_discuss_mode);
      const loopControl = typeof config.loop_control === 'object' && config.loop_control !== null ? config.loop_control as Record<string, unknown> : {};
      setMaxStepsPerTurn(nonNegativeInteger(loopControl.maxStepsPerTurn ?? loopControl.max_steps_per_turn));
      setGoalMaxTurns(nonNegativeInteger(loopControl.goalMaxTurns ?? loopControl.goal_max_turns));
      const idleRaw = loopControl.goalBackgroundIdleMinutes ?? loopControl.goal_background_idle_minutes;
      setGoalBackgroundIdleMinutes(
        idleRaw === undefined || idleRaw === null || idleRaw === ''
          ? 5
          : nonNegativeInteger(idleRaw),
      );
      const experimental = config.experimental as Record<string, unknown> | undefined;
      setLegacyCollaboration(experimental?.legacy_collaboration === true);
      if (typeof experimental?.auto_update === 'boolean') setAutoUpdate(experimental.auto_update);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : tr('Failed to load settings', '加载设置失败'));
    } finally { setLoading(false); }
  }, [tr]);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    setSaveMessage(''); setSaveError(false);
    setSaving(true);
    try {
      const patch: Record<string, unknown> = {
        default_permission_mode: permissionMode,
        default_discuss_mode: legacyCollaboration && discussMode,
        experimental: { auto_update: autoUpdate, legacy_collaboration: legacyCollaboration },
        loop_control: {
          max_steps_per_turn: maxStepsPerTurn,
          goal_max_turns: goalMaxTurns,
          goal_background_idle_minutes: goalBackgroundIdleMinutes,
        },
      };
      await api.updateConfig(patch);
      window.dispatchEvent(new Event('nori:experimental-features-changed'));
      setSaveMessage(tr('Settings saved', '设置已保存'));
    } catch (error) {
      setSaveError(true);
      setSaveMessage(error instanceof Error ? error.message : tr('Failed to save', '保存失败'));
    } finally { setSaving(false); }
  };

  const changeTheme = (mode: ThemeMode) => { setTheme(mode); applyThemeMode(mode); };
  const changeAccent = (color: string) => { setThemeColor(color); applyThemeColor(color); };
  const changeUiScale = (scale: UiScale) => { setUiScale(scale); applyUiScale(scale); };
  const changeSoundPreferences = (patch: Partial<typeof soundPreferences>) => {
    setSoundPreferences(previous => saveSoundPreferences({ ...previous, ...patch }));
  };

  return <div className="settings-panel">
    <section className="settings-card">
      <div className="settings-card-heading"><h2>{tr('Message colors', '消息胶囊配色')}</h2></div>
      <div className="settings-card-body capsule-options">
        {(['user', 'manager', 'task'] as const).map(role => {
          const label = { user: tr('You', '用户'), manager: 'Manager', task: tr('Task Agent', '任务 Agent') }[role];
          return <label key={role}><input type="color" aria-label={label} value={colors[role]} onChange={e => updateColors({ ...colors, [role]: e.target.value })}/>{label}</label>;
        })}
        <button type="button" className="btn-icon" title={tr('Reset colors', '恢复默认配色')} onClick={() => updateColors(capsuleDefaults)}><Icon name="refresh" size={14}/></button>
      </div>
    </section>
    <section className="settings-card"><div className="settings-card-heading"><span>{tr('Notifications', '通知')}</span><h2>{tr('Sound feedback', '声音反馈')}</h2><p>{tr('Short local cues for completion, attention, and failures.', '在完成、需要处理和失败时播放简短的本地提示音。')}</p></div><div className="settings-card-body">
      <SettingRow label={tr('Notification sounds', '通知音效')} desc={tr('Play sounds for main responses, agents, approvals, and errors.', '为主回复、智能体、授权和错误播放提示音。')}><Toggle checked={soundPreferences.enabled} onChange={enabled => changeSoundPreferences({ enabled })} ariaLabel={tr('Enable notification sounds', '启用通知音效')} /></SettingRow>
      <SettingRow label={tr('Sound volume', '音效音量')} desc={tr('Only affects Nori notification sounds.', '仅影响 Nori 的通知音效。')}><div className="sound-volume-control"><input aria-label={tr('Sound volume', '音效音量')} type="range" min="0" max="100" value={Math.round(soundPreferences.volume * 100)} disabled={!soundPreferences.enabled} onChange={event => changeSoundPreferences({ volume: Number(event.target.value) / 100 })}/><span>{Math.round(soundPreferences.volume * 100)}%</span><button type="button" className="sound-preview" disabled={!soundPreferences.enabled} onClick={() => playNotificationSound('complete', true)} title={tr('Preview sound', '试听音效')} aria-label={tr('Preview sound', '试听音效')}><Icon name="play" size={12}/></button></div></SettingRow>
    </div></section>
    <section className="settings-card"><div className="settings-card-heading"><span>Loop / Goal</span><h2>{tr('Execution limits', '执行轮次限制')}</h2><p>{tr('Control runaway tool loops and long-running goals. Enter 0 for unlimited turns, or to disable idle force-wake while still waiting on background agents.', '控制工具循环和长期 Goal。轮次填 0 表示无限；后台空闲强制唤醒填 0 表示只抑制无效续跑、不超时唤醒。')}</p></div><div className="settings-card-body">
      <SettingRow label={tr('Steps per turn', '单轮最大步骤')} desc={tr('Maximum model/tool steps in one turn. 0 disables the limit.', '每轮模型与工具的最大步骤数；0 表示不限制。')}><input aria-label={tr('Steps per turn', '单轮最大步骤')} type="number" min="0" step="1" className="input settings-control" value={maxStepsPerTurn} onChange={event => setMaxStepsPerTurn(nonNegativeInteger(event.target.value))}/></SettingRow>
      <SettingRow label={tr('Goal turns', 'Goal 最大轮次')} desc={tr('Default continuation-turn budget for new goals. 0 means unlimited.', '新 Goal 默认允许的连续轮次；0 表示无限。')}><input aria-label={tr('Goal turns', 'Goal 最大轮次')} type="number" min="0" step="1" className="input settings-control" value={goalMaxTurns} onChange={event => setGoalMaxTurns(nonNegativeInteger(event.target.value))}/></SettingRow>
      <SettingRow label={tr('Goal background idle (minutes)', 'Goal 后台空闲上限（分钟）')} desc={tr('While a goal is active and background agents/tasks are unfinished, suppress immediate goal wake. After this many minutes with no background progress, force-wake once. Default 5. 0 disables timeout wake only.', 'Goal 开启且后台未完成时抑制立即续跑；该分钟数内无后台进展则强制唤醒一次。默认 5；0 仅关闭超时唤醒。')}><input aria-label={tr('Goal background idle minutes', 'Goal 后台空闲分钟')} type="number" min="0" step="1" className="input settings-control" value={goalBackgroundIdleMinutes} onChange={event => setGoalBackgroundIdleMinutes(nonNegativeInteger(event.target.value))}/></SettingRow>
    </div></section>
    {loadError && <div className="settings-notice"><Icon name="alert" size={17} /><div><strong>{tr('Server settings are unavailable', '服务器设置不可用')}</strong><p>{loadError}</p></div><button className="btn btn-secondary btn-compact" onClick={() => void load()}>{tr('Retry', '重试')}</button></div>}

    <section className="settings-card"><div className="settings-card-heading"><span>{tr('Behavior', '行为')}</span><h2>{tr('Agent defaults', '智能体默认设置')}</h2></div><div className="settings-card-body">
      <SettingRow label={tr('Permission mode', '权限模式')} desc={tr('Choose how tool actions are approved.', '选择工具操作的审批方式。')}><select className="input settings-control" value={permissionMode} onChange={e => { setPermissionMode(e.target.value); }}><option value="auto">{tr('Automatic', '自动')}</option><option value="manual">{tr('Manual', '手动')}</option><option value="yolo">YOLO</option></select></SettingRow>
      <SettingRow label={tr('Deprecated: Team Chat and Discuss', '已弃用：Team Chat 和 Discuss')} desc={tr('Restore legacy meetings, sibling chat, and team navigation.', '恢复旧版会议、成员聊天和 Team 页面。')}><Toggle checked={legacyCollaboration} onChange={setLegacyCollaboration} ariaLabel={tr('Enable deprecated Team Chat and Discuss', '启用已弃用的 Team Chat 和 Discuss')} /></SettingRow>
      {legacyCollaboration && <SettingRow label={tr('Deprecated: Default Discuss', '已弃用：默认讨论')} desc={tr('New sessions start in Discuss only when this is enabled.', '仅在开启时，新会话默认进入讨论模式。')}><Toggle checked={discussMode} onChange={setDiscussMode} ariaLabel={tr('Enable Discuss by default', '默认开启讨论')} /></SettingRow>}
      <SettingRow label={tr('Rewind history', '回溯轮数')} desc={tr(`Keep between 1 and ${MAX_REWIND_LIMIT} prompt checkpoints.`, `保留 1-${MAX_REWIND_LIMIT} 轮对话与代码快照。`)}><input type="number" min={1} max={MAX_REWIND_LIMIT} className="input settings-control settings-number-input" value={rewindLimit} onChange={event => { const value = saveRewindLimit(Number(event.target.value)); setRewindLimit(value); }} /></SettingRow>
      <SettingRow label={tr('Auto update', '自动更新')} desc={tr('Automatically apply available updates.', '自动应用可用更新。')}><Toggle checked={autoUpdate} onChange={setAutoUpdate} /></SettingRow>
    </div></section>

    <section className="settings-card"><div className="settings-card-heading"><span>{tr('Appearance', '外观')}</span><h2>{tr('Workspace theme', '工作区主题')}</h2></div><div className="settings-card-body">
      <SettingRow label={tr('Color mode', '颜色模式')} desc={tr('Applied to the entire application.', '应用到整个应用。')}><div className="theme-segment"><button onClick={() => { changeTheme('dark'); }} className={theme === 'dark' ? 'active' : ''}><Icon name="moon" size={15}/>{tr('Dark', '深色')}</button><button onClick={() => { changeTheme('light'); }} className={theme === 'light' ? 'active' : ''}><Icon name="sun" size={15}/>{tr('Light', '浅色')}</button></div></SettingRow>
      <SettingRow label={tr('Accent color', '强调色')} desc={tr('Used for focus and primary actions.', '用于焦点与主要操作。')}><div className="accent-control"><input type="color" value={isHexColor(themeColor) ? themeColor : DEFAULT_ACCENT} onChange={e => { changeAccent(e.target.value); }}/><input className="input accent-value" value={themeColor} onChange={e => { changeAccent(e.target.value); }}/></div></SettingRow>
      <SettingRow label={tr('Interface language', '界面语言')} desc={tr('Applied immediately.', '立即生效。')}><select className="input settings-control" value={locale} onChange={e => { setLocale(e.target.value as Locale); }}><option value="zh-CN">简体中文</option><option value="en">English</option></select></SettingRow>
      <SettingRow label={tr('UI size', '界面大小')} desc={tr('Adjust the workspace density without changing the content.', '调整工作区界面密度，不改变内容。')}><div className="theme-segment ui-scale-segment"><button type="button" onClick={() => changeUiScale('compact')} className={uiScale === 'compact' ? 'active' : ''}>{tr('Compact', '紧凑')}</button><button type="button" onClick={() => changeUiScale('default')} className={uiScale === 'default' ? 'active' : ''}>{tr('Standard', '标准')}</button><button type="button" onClick={() => changeUiScale('large')} className={uiScale === 'large' ? 'active' : ''}>{tr('Large', '大')}</button></div></SettingRow>
    </div></section>

    <div className="settings-actions"><button className="btn btn-primary" onClick={() => void save()} disabled={saving || loading}>{saving ? tr('Saving…', '正在保存…') : tr('Save settings', '保存设置')}</button>{saveMessage && <span className={'settings-save-status ' + (saveError ? 'error' : 'success')}><Icon name={saveError ? 'alert' : 'check'} size={15}/>{saveMessage}</span>}</div>
  </div>;
}

function Toggle({ checked, onChange, ariaLabel }: { checked: boolean; onChange: (value: boolean) => void; ariaLabel?: string }) { return <label className="toggle"><input aria-label={ariaLabel} type="checkbox" checked={checked} onChange={e => { onChange(e.target.checked); }}/><span className="toggle-slider"/></label>; }
function SettingRow({ label, desc, children }: { label: string; desc: string; children: React.ReactNode }) { return <div className="setting-row"><div className="setting-copy"><strong>{label}</strong><span>{desc}</span></div><div className="setting-action">{children}</div></div>; }

function nonNegativeInteger(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric)) : 0;
}
