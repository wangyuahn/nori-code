import { useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import type { Session, SessionActivity } from '../api/client';
import { useI18n } from '../i18n';
import '../styles/activity.css';

export function taskActivity(session: Session, activity: readonly SessionActivity[], report?: { status?: string; summary?: string; received?: boolean }) {
  const reportStatus = report?.status ?? session.metadata?.team_report_status;
  const reportSummary = report?.summary ?? (typeof session.metadata?.team_report_summary === 'string' ? session.metadata.team_report_summary : undefined);
  const reportReceived = report?.received ?? session.metadata?.team_report_received === true;
  const live = activity.filter(item => item.session_id === session.id);
  const status = live.some(item => /waiting|approval|question/.test(item.status)) ? 'review'
    : live.length || session.status === 'running' ? 'running'
    : session.status === 'failed' || reportStatus === 'blocked' ? 'failed'
    : reportStatus === 'completed' && reportReceived ? 'completed'
    : reportStatus === 'needs_decision'
      || (reportStatus === 'completed' && !reportReceived)
      || session.status === 'waiting' ? 'review' : 'idle';
  const description = typeof session.metadata?.task_description === 'string' ? session.metadata.task_description : undefined;
  return { status, detail: description || reportSummary || session.last_prompt || session.metadata?.cwd } as const;
}

export function TaskActivity({ sessions, managerId, current, activity, reports, onOpen, loading, error, children, onRefresh }: {
  children: ReactNode; onRefresh: () => void; error: string | null;
  sessions: Session[]; managerId: string; current: string | null; activity: readonly SessionActivity[];
  reports: Record<string, { status?: string; summary?: string; received?: boolean }>;
  onOpen: (id: string) => void; loading: boolean;
}) {
  const { tr } = useI18n();
  const [filter, setFilter] = useState('all');
  const [manage, setManage] = useState(false);
  const labels = { running: tr('Running', '运行中'), failed: tr('Failed', '失败'), review: tr('Review', '待查看'), all: tr('All', '全部'), completed: tr('Completed', '已完成'), idle: tr('Idle', '空闲') };
  const rows = sessions.filter(s => s.id !== managerId && !s.archived && s.metadata?.parent_session_id === managerId && s.metadata?.session_role === 'task')
    .map(session => ({ session, ...taskActivity(session, activity, reports[session.id]) }))
    .filter(row => filter === 'all' || row.status === filter)
    .sort((a, b) => b.session.updated_at.localeCompare(a.session.updated_at));
  return <section className="activity-tool">
    <header>
      <strong>{manage ? tr('Manage tasks', '管理任务') : tr('Tasks', '任务')}</strong>
      {!manage && <button className="btn-icon" title={tr('Refresh', '刷新')} onClick={onRefresh} disabled={loading}><Icon name="refresh" size={15}/></button>}
      <button className="btn-icon" title={manage ? tr('Back to activity', '返回活动') : tr('Manage tasks', '管理任务')} onClick={() => setManage(!manage)}><Icon name={manage ? 'chevron-left' : 'archive'} size={15}/></button>
    </header>
    {manage ? children : <>
    <div className="activity-filters">{(['running', 'failed', 'review', 'completed', 'idle', 'all'] as const).map(key =>
      <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{labels[key]}</button>)}</div>
    <div className="activity-rows">
      {!rows.length && <p>{error || (loading ? tr('Loading…', '加载中…') : tr('No activity', '暂无活动'))}</p>}
      {rows.map(({ session, status, detail }) => <button className="activity-row" key={session.id} aria-current={current === session.id} onClick={() => onOpen(session.id)}>
        <i data-status={status}/><strong>{session.title || session.id}</strong>
        <time dateTime={session.updated_at}>{new Date(session.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time>
        <small title={detail}>{detail}</small><span>{labels[status]}</span>
      </button>)}
    </div>
    </>}
  </section>;
}
