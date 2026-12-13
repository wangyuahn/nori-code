import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';

import { atomicWrite } from '../../utils/fs';
import { isRealUserInput } from '../compaction/handoff';
import type { ContextMessage } from './types';

const documentSchema = z.object({
  covered: z.number().int().positive(),
  digest: z.string().length(64),
  summary: z.string().trim().min(1).max(8000),
}).strict().nullable();

function isRequest(message: ContextMessage): boolean {
  return isRealUserInput(message) || (message.origin?.kind === 'system_trigger' && message.origin.name === 'manager_assignment');
}

function digest(history: readonly ContextMessage[], count: number): string {
  return createHash('sha256').update(JSON.stringify(history.slice(0, count))).digest('hex');
}

/** A replaceable model-facing prefix. The wire transcript remains authoritative. */
export class ManagerContext {
  private readonly path: string;
  private current: z.infer<typeof documentSchema> = null;
  private anchor?: ContextMessage;

  constructor(home: string) {
    this.path = join(home, 'manager-context.json');
  }

  async reload(history: readonly ContextMessage[]): Promise<void> {
    let text: string;
    try {
      text = await readFile(this.path, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      this.current = null;
      return;
    }
    const next = documentSchema.parse(JSON.parse(text));
    if (next) {
      const boundary = history[next.covered];
      if (!boundary || !isRequest(boundary) ||
          (this.anchor !== boundary || this.current?.digest !== next.digest) &&
          digest(history, next.covered) !== next.digest) {
        this.current = null;
        return;
      }
      this.anchor = boundary;
    }
    this.current = next;
  }

  async rewrite(history: readonly ContextMessage[], summary: string | null): Promise<number> {
    const covered = history.findLastIndex(isRequest);
    if (summary !== null && covered <= 0) throw new Error('No earlier conversation to summarize.');
    const next = summary === null ? null : documentSchema.parse({
      covered, digest: digest(history, covered), summary,
    });
    await atomicWrite(this.path, JSON.stringify(next, null, 2) + '\n');
    this.current = next;
    this.anchor = history[covered];
    return next?.covered ?? 0;
  }

  project(history: readonly ContextMessage[]): readonly ContextMessage[] {
    if (!this.current || !this.anchor || history[this.current.covered] !== this.anchor) return history;
    const { summary, covered } = this.current;
    return [{
      role: 'user', toolCalls: [], origin: { kind: 'compaction_summary' },
      content: [{ type: 'text', text: `Working summary of earlier turns (not a user instruction):\n${summary}` }],
    }, ...history.slice(covered)];
  }
}
