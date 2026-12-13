import { z } from 'zod';
import type { ContextMemory } from '../../../agent/context';
import type { BuiltinTool } from '../../../agent/tool';
import type { ToolExecution } from '../../../loop/types';
import type { SessionSubagentHost } from '../../../session/subagent-host';
import { toInputJsonSchema } from '../../support/input-schema';

const ManagerContextSchema = z.object({ summary: z.string().trim().min(1).max(8000).nullable() }).strict();

export class ManagerContextTool implements BuiltinTool<z.infer<typeof ManagerContextSchema>> {
  readonly name = 'ManagerContext';
  readonly description = 'Replace older turns in your model context with a concise working summary. The latest user request and everything after it stay intact. Pass null to restore the retained history.';
  readonly parameters = toInputJsonSchema(ManagerContextSchema);
  constructor(private readonly context: ContextMemory) {}
  resolveExecution(args: z.infer<typeof ManagerContextSchema>): ToolExecution {
    return {
      description: 'Updating working context',
      approvalRule: this.name,
      execute: async () => {
        const store = this.context.managerContext;
        if (!store) throw new Error('Working context is unavailable for this agent.');
        const covered = await store.rewrite(this.context.history, args.summary);
        return { output: JSON.stringify({ covered }) };
      },
    };
  }
}

const CreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  objective: z.string().trim().min(1).max(4_000),
  cwd: z.string().trim().min(1),
}).strict();

export class TaskSessionCreateTool implements BuiltinTool<z.infer<typeof CreateSchema>> {
  readonly name = 'TaskSessionCreate';
  readonly description = 'Create one persistent task conversation for a feature. Choose an absolute project cwd; the user’s project hint is optional. Reuse this conversation for subsequent fixes. Use TaskSessionAssign to start work.';
  readonly parameters = toInputJsonSchema(CreateSchema);
  constructor(private readonly host: SessionSubagentHost) {}
  resolveExecution(args: z.infer<typeof CreateSchema>): ToolExecution {
    return {
      description: `Creating task ${args.name}`,
      approvalRule: this.name,
      execute: async () => ({ output: JSON.stringify(await this.host.createTaskSession(args.name, args.objective, args.cwd)) }),
    };
  }
}

const AssignSchema = z.object({
  session_id: z.string().trim().min(1),
  task: z.string().trim().min(1),
}).strict();

export class TaskSessionAssignTool implements BuiltinTool<z.infer<typeof AssignSchema>> {
  readonly name = 'TaskSessionAssign';
  readonly description = 'Start work or request a correction in an existing idle task conversation owned by the manager. Give the objective, constraints and acceptance criteria. The assignment is added to its durable task description, then the task runs independently and reports back.';
  readonly parameters = toInputJsonSchema(AssignSchema);
  constructor(private readonly host: SessionSubagentHost) {}
  resolveExecution(args: z.infer<typeof AssignSchema>): ToolExecution {
    return {
      description: 'Assigning task conversation',
      approvalRule: this.name,
      execute: async ({ signal }) => ({ output: JSON.stringify(await this.host.assignTaskSession(args.session_id, args.task, signal)) }),
    };
  }
}

const DescriptionSchema = z.object({
  session_id: z.string().trim().min(1),
  description: z.string().trim().min(1).max(8_000),
}).strict();

export class TaskSessionDescriptionTool implements BuiltinTool<z.infer<typeof DescriptionSchema>> {
  readonly name = 'TaskSessionDescription';
  readonly description = 'Update a durable task conversation description with its objective, current state, decisions, constraints and next steps. Keep it accurate so you can resume the task without asking its Agent for context.';
  readonly parameters = toInputJsonSchema(DescriptionSchema);
  constructor(private readonly host: SessionSubagentHost) {}
  resolveExecution(args: z.infer<typeof DescriptionSchema>): ToolExecution {
    return {
      description: 'Updating task description',
      approvalRule: this.name,
      execute: async () => {
        await this.host.updateTaskSessionDescription(args.session_id, args.description);
        return { output: JSON.stringify({ sessionId: args.session_id, description: args.description }) };
      },
    };
  }
}

const StatusSchema = z.object({
  query: z.string().trim().max(200).optional(),
  cwd: z.string().trim().min(1).optional(),
}).strict();
export class TaskSessionStatusTool implements BuiltinTool<z.infer<typeof StatusSchema>> {
  readonly name = 'TaskSessionStatus';
  readonly description = 'List task conversations owned by the manager, including session id, project directory, running state, current assignment and report. Optionally filter by a feature keyword or exact cwd to find the conversation to reuse.';
  readonly parameters = toInputJsonSchema(StatusSchema);
  constructor(private readonly host: SessionSubagentHost) {}
  resolveExecution(args: z.infer<typeof StatusSchema>): ToolExecution {
    return {
      description: 'Reading task conversations',
      approvalRule: this.name,
      execute: async () => ({ output: JSON.stringify(await this.host.getTaskSessions(args.query, args.cwd)) }),
    };
  }
}
