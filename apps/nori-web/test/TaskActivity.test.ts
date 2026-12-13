import { describe, expect, it } from 'vitest';

import { taskActivity } from '../src/components/TaskActivity';
import type { Session, SessionActivity } from '../src/api/client';

const session: Session = {
  id: 'task-1',
  title: 'Task',
  status: 'idle',
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  metadata: { session_role: 'task', cwd: '/work/project' },
};

describe('taskActivity', () => {
  it('keeps a newly created unreported task idle', () => {
    expect(taskActivity(session, [], { status: 'unreported' }).status).toBe('idle');
  });

  it('shows task execution and waiting activity with priority over stale reports', () => {
    const running: SessionActivity[] = [
      { session_id: session.id, agent_id: 'main', kind: 'agent', status: 'running' },
    ];
    const waiting: SessionActivity[] = [
      { session_id: session.id, agent_id: 'main', kind: 'agent', status: 'awaiting_approval' },
    ];

    expect(taskActivity(session, running, { status: 'completed', received: true }).status).toBe('running');
    expect(taskActivity(session, waiting).status).toBe('review');
  });

  it('distinguishes received reports, decisions, and blocked work', () => {
    expect(taskActivity(session, [], { status: 'completed', received: true }).status).toBe('completed');
    expect(taskActivity(session, [], { status: 'needs_decision' }).status).toBe('review');
    expect(taskActivity(session, [], { status: 'blocked' }).status).toBe('failed');
  });
});
