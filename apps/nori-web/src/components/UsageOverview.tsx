import { useMemo, useState } from 'react';
import type { ModelCatalogItem, Session } from '../api/client';
import { useI18n } from '../i18n';

type UsageRange = 'all' | '30d' | '7d';
type UsageTab = 'overview' | 'models';

export interface UsageSummary {
  sessions: number;
  messages: number;
  tokens: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  peakHour: number | null;
  favoriteModel: string;
  activityByDay: Map<string, number>;
  models: Array<{ model: string; sessions: number; messages: number; tokens: number }>;
}

type DashboardRange = '7d' | '30d' | 'year';

export function UsageDashboard({ sessions, models }: { sessions: Session[]; models: ModelCatalogItem[] }) {
  const { tr } = useI18n();
  const [range, setRange] = useState<DashboardRange>('7d');
  const [provider, setProvider] = useState('all');
  const now = new Date();
  const modelCatalog = useMemo(() => new Map(models.map(item => [item.model, item])), [models]);
  const usageRows = useMemo(() => sessions.flatMap(session => session.usage_by_day ?? []), [sessions]);
  const providers = useMemo(() => [...new Map(models.map(item => [item.provider, item.provider_name || item.provider])).entries()], [models]);
  const providerModels = useMemo(() => new Set(models.filter(item => item.provider === provider).map(item => item.model)), [models, provider]);
  const includesModel = (model: string) => provider === 'all' || providerModels.has(model);
  const filteredRows = usageRows.filter(row => includesModel(row.model));
  const days = range === 'year' ? 12 : range === '30d' ? 30 : 7;
  const bucketDates = Array.from({ length: days }, (_, index) => {
    const date = range === 'year'
      ? new Date(now.getFullYear(), index, 1)
      : new Date(now);
    if (range !== 'year') date.setDate(date.getDate() - (days - 1 - index));
    return date;
  });
  const buckets = bucketDates.map(date => {
    const key = range === 'year' ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : localDayKey(date);
    const rows = filteredRows.filter(row => row.date.startsWith(key));
    return { key, date, tokens: rows.reduce((total, row) => total + row.input_tokens + row.output_tokens + row.cache_read_tokens + row.cache_creation_tokens, 0), rows };
  });
  const totalInRange = buckets.reduce((total, bucket) => total + bucket.tokens, 0);
  const selectedKeys = new Set(buckets.map(bucket => bucket.key));
  const periodRows = filteredRows.filter(row => selectedKeys.has(range === 'year' ? row.date.slice(0, 7) : row.date));
  const periodInput = periodRows.reduce((sum, row) => sum + row.input_tokens + row.cache_read_tokens + row.cache_creation_tokens, 0);
  const periodOutput = periodRows.reduce((sum, row) => sum + row.output_tokens, 0);
  const max = Math.max(1, ...buckets.map(bucket => bucket.tokens));
  const modelUsage = new Map<string, { tokens: number; sessions: Set<string>; input: number; output: number }>();
  for (const session of sessions) {
    const rows = (session.usage_by_day ?? []).filter(row => includesModel(row.model));
    if ((session.usage_by_day?.length ?? 0) > 0) {
      for (const row of rows) {
        const current = modelUsage.get(row.model) ?? { tokens: 0, sessions: new Set<string>(), input: 0, output: 0 };
        current.tokens += row.input_tokens + row.output_tokens + row.cache_read_tokens + row.cache_creation_tokens;
        current.input += row.input_tokens + row.cache_read_tokens + row.cache_creation_tokens;
        current.output += row.output_tokens;
        current.sessions.add(session.id);
        modelUsage.set(row.model, current);
      }
    } else {
      const model = session.agent_config?.model;
      if (!model || !includesModel(model)) continue;
      const current = modelUsage.get(model) ?? { tokens: 0, sessions: new Set<string>(), input: 0, output: 0 };
      const usage = session.usage;
      const input = (usage?.input_tokens ?? 0) + (usage?.cache_read_tokens ?? 0) + (usage?.cache_creation_tokens ?? 0);
      const output = usage?.output_tokens ?? 0;
      current.tokens += input + output;
      current.input += input;
      current.output += output;
      current.sessions.add(session.id);
      modelUsage.set(model, current);
    }
  }
  const modelsSorted = [...modelUsage.entries()].map(([model, value]) => ({ model, ...value })).sort((a, b) => b.tokens - a.tokens);
  const totalHistorical = [...modelUsage.values()].reduce((sum, item) => sum + item.tokens, 0);
  const sessionCount = new Set(sessions.filter(session => (session.usage_by_day ?? []).some(row => includesModel(row.model) && selectedKeys.has(range === 'year' ? row.date.slice(0, 7) : row.date))).map(session => session.id)).size;
  const hover = (bucket: typeof buckets[number]) => range === 'year'
    ? bucket.date.toLocaleDateString(undefined, { year: 'numeric', month: 'long' })
    : bucket.date.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

  return <section className="usage-dashboard" aria-label={tr('Usage statistics', '用量统计')}>
    <header className="usage-dashboard-heading"><div><p>{tr('Usage estimated from recorded tokens.', '根据已记录的 Token 统计用量。')}</p></div>
      <label className="usage-provider-select"><span>{tr('Service', '服务')}</span><select value={provider} onChange={event => setProvider(event.target.value)}><option value="all">{tr('All services', '全部服务')}</option>{providers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
    </header>
    <section className="usage-period-panel">
      <div className="usage-chart-head"><div><span>{range === '7d' ? tr('Last 7 days', '最近 7 天') : range === '30d' ? tr('Last 30 days', '最近 30 天') : tr('This year', '本年')}</span><strong>{formatTokens(totalInRange)} <small>Tokens</small></strong></div>
        <div className="usage-range" role="group" aria-label={tr('Usage period', '统计周期')}>{(['7d', '30d', 'year'] as const).map(value => <button type="button" key={value} aria-pressed={range === value} onClick={() => setRange(value)}>{value === '7d' ? tr('7 days', '7 天') : value === '30d' ? tr('30 days', '30 天') : tr('This year', '本年')}</button>)}</div>
      </div>
      <div className={`usage-chart ${range === 'year' ? 'monthly' : ''}`} style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }} role="img" aria-label={tr('Token usage by day', '每日 Token 用量')}>
        {buckets.map((bucket, index) => <div className="usage-bar-slot" key={bucket.key}>
          <span className="usage-bar-tooltip"><time>{hover(bucket)}</time><b>{formatTokens(bucket.tokens)} Tokens</b></span>
          <i className="usage-bar" style={{ height: `${bucket.tokens === 0 ? 0 : Math.max(3, bucket.tokens / max * 80)}%` }} title={`${hover(bucket)}: ${bucket.tokens.toLocaleString()} Tokens`}/>
          {(range === '7d' || range === '30d' && (index === 0 || index === 7 || index === 14 || index === 21 || index === buckets.length - 1) || range === 'year') && <small>{range === 'year' ? bucket.date.toLocaleDateString(undefined, { month: 'short' }) : bucket.date.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })}</small>}
        </div>)}
        {totalInRange === 0 && <p className="usage-chart-empty">{tr('No dated usage in this period', '此周期暂无按日记录的用量')}</p>}
      </div>
      <div className="usage-stat-grid">
        <UsageMetric label={tr('Sessions', '会话')} value={sessionCount.toLocaleString()}/>
        <UsageMetric label={tr('Average per session', '平均每会话')} value={formatTokens(sessionCount ? Math.round(totalInRange / sessionCount) : 0)}/>
        <UsageMetric label={tr('Input tokens', '输入 tokens')} value={formatTokens(periodInput)}/>
        <UsageMetric label={tr('Output tokens', '输出 tokens')} value={formatTokens(periodOutput)}/>
      </div>
    </section>
    <h2 className="usage-model-heading">{tr('By model', '按模型')}</h2>
    <section className="usage-model-panel" aria-label={tr('Usage by model', '按模型用量')}>
      <div className="usage-donut-wrap"><div className="usage-donut" style={{ background: donutGradient(modelsSorted.map(row => row.tokens)) }}><div><strong>{formatTokens(totalHistorical)}</strong><span>Tokens</span></div></div></div>
      <div className="usage-model-rows">{modelsSorted.length === 0 ? <p>{tr('No token usage recorded yet.', '暂无 Token 用量记录。')}</p> : modelsSorted.map((row, index) => <div className="usage-model-row" key={row.model}>
        <i style={{ background: USAGE_COLORS[index % USAGE_COLORS.length] }}/><span><strong>{modelCatalog.get(row.model)?.display_name || row.model}</strong><small>{row.sessions.size} {tr('sessions', '个会话')}</small></span><small>{totalHistorical ? Math.round(row.tokens / totalHistorical * 100) : 0}%</small><b>{formatTokens(row.tokens)}</b>
      </div>)}</div>
    </section>
  </section>;
}

const USAGE_COLORS = ['#ef4e9b', '#4d9fff', '#36c5b5', '#f4a340', '#9b72f2', '#e66d59'];

function donutGradient(values: number[]): string {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!total) return 'conic-gradient(var(--nori-border) 0 100%)';
  let cursor = 0;
  return `conic-gradient(${values.map((value, index) => {
    const start = cursor / total * 100;
    cursor += value;
    return `${USAGE_COLORS[index % USAGE_COLORS.length]} ${start}% ${cursor / total * 100}%`;
  }).join(',')})`;
}

export function UsageOverview({ sessions, models }: { sessions: Session[]; models: ModelCatalogItem[] }) {
  const { tr } = useI18n();
  const [range, setRange] = useState<UsageRange>('all');
  const [tab, setTab] = useState<UsageTab>('overview');
  const summary = useMemo(() => summarizeUsage(sessions, range), [range, sessions]);
  const modelNames = useMemo(() => new Map(models.map(model => [model.model, model.display_name || model.model])), [models]);
  const heatmap = useMemo(() => buildHeatmap(summary.activityByDay), [summary.activityByDay]);

  return <section className="initial-usage" aria-label={tr('Usage statistics', '用量统计')}>
    <header className="initial-usage-header">
      <div className="initial-usage-tabs" role="tablist" aria-label={tr('Usage view', '用量视图')}>
        <button type="button" className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>{tr('Overview', '概览')}</button>
        <button type="button" className={tab === 'models' ? 'active' : ''} onClick={() => setTab('models')}>{tr('Models', '模型')}</button>
      </div>
      <div className="initial-usage-range" role="group" aria-label={tr('Usage period', '统计周期')}>
        {(['all', '30d', '7d'] as const).map(value => <button type="button" key={value} className={range === value ? 'active' : ''} onClick={() => setRange(value)}>{value === 'all' ? tr('All', '全部') : value === '30d' ? tr('30d', '30 天') : tr('7d', '7 天')}</button>)}
      </div>
    </header>

    {tab === 'overview' ? <>
      <div className="initial-usage-metrics">
        <UsageMetric label={tr('Sessions', '会话')} value={formatNumber(summary.sessions)}/>
        <UsageMetric label={tr('Messages', '消息')} value={formatNumber(summary.messages)}/>
        <UsageMetric label={tr('Total tokens', '总 token')} value={formatTokens(summary.tokens)}/>
        <UsageMetric label={tr('Active days', '活跃天数')} value={formatNumber(summary.activeDays)}/>
        <UsageMetric label={tr('Current streak', '当前连续')} value={tr(`${summary.currentStreak}d`, `${summary.currentStreak} 天`)}/>
        <UsageMetric label={tr('Longest streak', '最长连续')} value={tr(`${summary.longestStreak}d`, `${summary.longestStreak} 天`)}/>
        <UsageMetric label={tr('Peak hour', '高峰时段')} value={summary.peakHour === null ? '-' : formatHour(summary.peakHour)}/>
        <UsageMetric label={tr('Favorite model', '常用模型')} value={modelNames.get(summary.favoriteModel) ?? summary.favoriteModel}/>
      </div>
      <div className="usage-heatmap" aria-label={tr('Activity over the last 12 weeks', '最近 12 周活跃度')}>
        {heatmap.map(day => <i key={day.key} className={`level-${day.level}`} title={`${day.key}: ${day.value} ${tr('messages', '条消息')}`}/>)}
      </div>
    </> : <div className="usage-model-list">
      {summary.models.length === 0 ? <p>{tr('No model usage recorded yet.', '暂无模型用量记录。')}</p> : summary.models.map(model => <div key={model.model}>
        <span><strong>{modelNames.get(model.model) ?? model.model}</strong><small>{model.sessions} {tr('sessions', '个会话')} · {model.messages} {tr('messages', '条消息')}</small></span>
        <b>{formatTokens(model.tokens)}</b>
      </div>)}
    </div>}
  </section>;
}

function UsageMetric({ label, value }: { label: string; value: string }) {
  return <div><span>{label}</span><strong title={value}>{value}</strong></div>;
}

export function summarizeUsage(sessions: Session[], range: UsageRange, now = new Date()): UsageSummary {
  const cutoff = range === 'all' ? Number.NEGATIVE_INFINITY : now.getTime() - (range === '30d' ? 30 : 7) * 86_400_000;
  const filtered = sessions.filter(session => Date.parse(session.updated_at) >= cutoff);
  const activityByDay = new Map<string, number>();
  const activityByHour = new Map<number, number>();
  const byModel = new Map<string, { sessions: number; messages: number; tokens: number }>();
  let messages = 0;
  let tokens = 0;

  for (const session of filtered) {
    const messageCount = session.message_count ?? 0;
    const sessionTokens = usageTokens(session);
    messages += messageCount;
    tokens += sessionTokens;
    const date = new Date(session.updated_at);
    const day = localDayKey(date);
    activityByDay.set(day, (activityByDay.get(day) ?? 0) + Math.max(1, messageCount));
    activityByHour.set(date.getHours(), (activityByHour.get(date.getHours()) ?? 0) + Math.max(1, messageCount));
    const model = session.agent_config?.model?.trim();
    if (!model || model.toLowerCase() === 'unknown') continue;
    const prior = byModel.get(model) ?? { sessions: 0, messages: 0, tokens: 0 };
    byModel.set(model, { sessions: prior.sessions + 1, messages: prior.messages + messageCount, tokens: prior.tokens + sessionTokens });
  }

  const activeDayKeys = [...activityByDay.keys()].sort();
  const streaks = calculateStreaks(activeDayKeys, now);
  const models = [...byModel.entries()]
    .map(([model, value]) => ({ model, ...value }))
    .sort((left, right) => right.tokens - left.tokens || right.messages - left.messages || right.sessions - left.sessions);
  const peakHour = [...activityByHour.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? null;

  return {
    sessions: filtered.length,
    messages,
    tokens,
    activeDays: activeDayKeys.length,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    peakHour,
    favoriteModel: models[0]?.model ?? (filtered.length === 0 ? 'Unknown' : '-'),
    activityByDay,
    models,
  };
}

function usageTokens(session: Session): number {
  const usage = session.usage;
  if (!usage) return 0;
  return usage.input_tokens + usage.output_tokens + usage.cache_read_tokens + usage.cache_creation_tokens;
}

function calculateStreaks(dayKeys: string[], now: Date): { current: number; longest: number } {
  if (dayKeys.length === 0) return { current: 0, longest: 0 };
  const dayNumbers = [...new Set(dayKeys.map(key => Math.floor(new Date(`${key}T00:00:00`).getTime() / 86_400_000)))].sort((a, b) => a - b);
  let longest = 1;
  let running = 1;
  for (let index = 1; index < dayNumbers.length; index++) {
    running = dayNumbers[index]! - dayNumbers[index - 1]! === 1 ? running + 1 : 1;
    longest = Math.max(longest, running);
  }
  const today = Math.floor(new Date(localDayKey(now) + 'T00:00:00').getTime() / 86_400_000);
  const last = dayNumbers.at(-1)!;
  if (today - last > 1) return { current: 0, longest };
  let current = 1;
  for (let index = dayNumbers.length - 1; index > 0; index--) {
    if (dayNumbers[index]! - dayNumbers[index - 1]! !== 1) break;
    current++;
  }
  return { current, longest };
}

function buildHeatmap(activity: Map<string, number>): Array<{ key: string; value: number; level: number }> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const max = Math.max(1, ...activity.values());
  return Array.from({ length: 84 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (83 - index));
    const key = localDayKey(date);
    const value = activity.get(key) ?? 0;
    return { key, value, level: value === 0 ? 0 : Math.max(1, Math.ceil(value / max * 4)) };
  });
}

function localDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatNumber(value: number): string {
  return value.toLocaleString();
}

function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 1 : 2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K`;
  return value.toLocaleString();
}

function formatHour(hour: number): string {
  const normalized = hour % 12 || 12;
  return `${normalized} ${hour < 12 ? 'AM' : 'PM'}`;
}
