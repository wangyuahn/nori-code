import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'pathe';
import { afterEach, describe, expect, it } from 'vitest';

import { SessionStore } from '../../src/session/store';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })));
});

describe('session store titles', () => {
  it('does not expose a persisted system reminder as a session title', async () => {
    const homeDir = await mkdtemp(join(tmpdir(), 'nori-session-title-'));
    tempDirs.push(homeDir);
    const store = new SessionStore(homeDir);
    const created = await store.create({ id: 'session_title_test', workDir: join(homeDir, 'work') });
    await writeFile(join(created.sessionDir, 'state.json'), JSON.stringify({
      title: '<system-reminder>Generate a title.</system-reminder>',
      isCustomTitle: false,
    }));

    expect((await store.get(created.id)).title).toBeUndefined();
  });

  it('aggregates usage records by their recorded local date and model', async () => {
    const homeDir = await mkdtemp(join(tmpdir(), 'nori-session-usage-'));
    tempDirs.push(homeDir);
    const store = new SessionStore(homeDir);
    const created = await store.create({ id: 'session_usage_test', workDir: join(homeDir, 'work') });
    const wirePath = join(created.sessionDir, 'agents', 'main', 'wire.jsonl');
    await mkdir(join(created.sessionDir, 'agents', 'main'), { recursive: true });
    const usage = { inputOther: 100, output: 25, inputCacheRead: 10, inputCacheCreation: 5 };
    await writeFile(wirePath, [
      JSON.stringify({ type: 'usage.record', model: 'model-a', usage, time: new Date(2026, 6, 13, 11).getTime() }),
      JSON.stringify({ type: 'usage.record', model: 'model-a', usage: { ...usage, output: 35 }, time: new Date(2026, 6, 14, 11).getTime() }),
    ].join('\n') + '\n');

    const summary = await store.get(created.id);
    expect(summary.usageByDay).toEqual({
      '2026-07-13': { 'model-a': usage },
      '2026-07-14': { 'model-a': { ...usage, output: 35 } },
    });
  });
});
