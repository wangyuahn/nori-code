import { describe, expect, it } from 'vitest';

import { DEFAULT_AGENT_PROFILES, loadAgentProfilesFromSources } from '../../src/profile';

const promptContext = {
  osEnv: {
    osKind: 'macOS',
    osArch: 'arm64',
    osVersion: '0',
    shellName: 'bash',
    shellPath: '/bin/bash',
  },
  cwd: '/workspace',
  now: '2026-05-09T00:00:00.000Z',
  cwdListing: 'LISTING_SNAPSHOT',
  agentsMd: 'AGENTS_MD_BODY',
  skills: '- test-skill: does things\n  Path: /skills/test/SKILL.md',
} as const;

/**
 * The three general execution profiles share the task-agent system prompt.
 */
const BUNDLED = ['agent', 'nori-agent', 'nori-coder'] as const;

describe('default agent profiles', () => {
  it('loads the bundled default system prompt from embedded sources', () => {
    const prompt = DEFAULT_AGENT_PROFILES['agent']?.systemPrompt(promptContext);

    expect(prompt).toContain('You are Nori Code');
    expect(prompt).toContain('Available skills');
    expect(prompt).toContain('/workspace');
  });

  it('loads dedicated manager and task profiles with their intended tool boundaries', () => {
    const manager = DEFAULT_AGENT_PROFILES['manager'];
    const task = DEFAULT_AGENT_PROFILES['task'];
    expect(manager?.tools).toContain('TaskSessionCreate');
    expect(manager?.tools).not.toContain('Bash');
    expect(manager?.systemPrompt(promptContext)).toContain('permanent point of contact');
    expect(manager?.systemPrompt(promptContext)).toContain('Delegate all project inspection');
    expect(manager?.systemPrompt(promptContext)).not.toContain('Discuss first');
    expect(task?.tools).toContain('Write');
    expect(task?.systemPrompt(promptContext)).toContain('Own the requested feature');
    expect(task?.systemPrompt(promptContext)).toContain('Work directly by default');
  });

  it('keeps static instructions before dynamic prompt context', () => {
    const prompt = DEFAULT_AGENT_PROFILES['agent']?.systemPrompt(promptContext) ?? '';

    expect(prompt.indexOf('Use this as your basic understanding of the project structure.')).toBeLessThan(
      prompt.indexOf('LISTING_SNAPSHOT'),
    );
    expect(prompt.indexOf('User instructions given directly in the conversation')).toBeLessThan(
      prompt.indexOf('AGENTS_MD_BODY'),
    );
    expect(prompt.indexOf('Only read skill details when needed')).toBeLessThan(
      prompt.indexOf('- test-skill: does things'),
    );
  });

  it('lists the goal tools only on the profiles that own a user goal', () => {
    for (const name of ['agent', 'nori-agent']) {
      const tools = DEFAULT_AGENT_PROFILES[name]?.tools ?? [];
      expect(tools).toEqual(expect.arrayContaining(['CreateGoal', 'GetGoal']));
    }
    // `nori-coder` is the read-only coordinating lead; it manages the Team but
    // does not own the goal lifecycle.
    const coderTools = DEFAULT_AGENT_PROFILES['nori-coder']?.tools ?? [];
    expect(coderTools).not.toContain('CreateGoal');
    expect(coderTools).not.toContain('GetGoal');
  });

  it('no longer ships a temporary-delegation tool on any profile', () => {
    for (const name of BUNDLED) {
      const profile = DEFAULT_AGENT_PROFILES[name];
      expect(profile?.tools).not.toContain('SubAgent');
      expect(profile?.systemPrompt(promptContext)).not.toContain('SubAgent');
    }
  });

  it('separates manager delegation tools from task execution and legacy collaboration', () => {
    const manager = DEFAULT_AGENT_PROFILES['manager']?.tools ?? [];
    const task = DEFAULT_AGENT_PROFILES['task']?.tools ?? [];
    expect(manager).toContain('TaskSessionCreate');
    expect(manager).toContain('TaskSessionAssign');
    expect(manager).toContain('TaskSessionStatus');
    expect(manager).not.toContain('TeamDecide');
    expect(manager).toContain('Write');
    expect(manager).not.toContain('SessionSearch');
    expect(manager).not.toContain('TeamDM');
    expect(task).toContain('Write');
    expect(task).toContain('TeamCreate');
    expect(task).toContain('TeamAssign');
    expect(task).not.toContain('TeamDecide');
    expect(task).not.toContain('TeamSpeak');
    expect(task).not.toContain('TeamBroadcast');
    expect(DEFAULT_AGENT_PROFILES['task']?.systemPrompt(promptContext)).not.toContain('TeamDecide');
  });

  it('fails loudly when an embedded system prompt source is missing', () => {
    expect(() =>
      loadAgentProfilesFromSources(['profile/default/agent.yaml'], {
        'profile/default/agent.yaml': 'name: agent\nsystemPromptPath: ./missing.md\n',
      }),
    ).toThrow(/Embedded agent profile source missing: profile\/default\/missing\.md/);
  });

  it('gates the Skills section on the Skill tool', () => {
    // `agent` and `nori-agent` render the listing; `nori-coder`'s prompt is a
    // deliberately minimal coordination brief with no {{ KIMI_SKILLS }} slot.
    for (const name of ['agent', 'nori-agent']) {
      const prompt = DEFAULT_AGENT_PROFILES[name]?.systemPrompt(promptContext) ?? '';
      expect(DEFAULT_AGENT_PROFILES[name]?.tools).toContain('Skill');
      expect(prompt).toContain('- test-skill: does things');
    }

    // A profile without the Skill tool must get neither the heading nor the
    // listing: `buildTemplateVars` blanks KIMI_SKILLS, which collapses the
    // `{% if %}` block. The gate is the tool list, not the YAML.
    const profiles = loadAgentProfilesFromSources(['profile/custom/skill-less.yaml'], {
      'profile/custom/skill-less.yaml':
        'name: skill-less\nsystemPromptPath: ./skill-less.md\ntools:\n  - Read\n',
      'profile/custom/skill-less.md':
        '{% if KIMI_SKILLS %}# Skills\n\n{{ KIMI_SKILLS }}\n{% endif %}',
    });
    const prompt = profiles['skill-less']?.systemPrompt(promptContext) ?? '';
    expect(prompt).not.toContain('# Skills');
    expect(prompt).not.toContain('- test-skill: does things');
  });

  it('keeps optional-tool guidance out of the shared system prompt entirely', () => {
    // Tool-coupled guidance lives in each tool's own description, which the schema
    // layer ships ONLY when the tool is registered — that is the availability gate, for
    // free. So the shared prompts must not name optional tools at all (no per-tool
    // {% if %} reconstruction of availability).
    for (const name of BUNDLED) {
      const prompt = DEFAULT_AGENT_PROFILES[name]?.systemPrompt(promptContext) ?? '';
      expect(prompt).not.toContain('Launch multiple explore agents concurrently');
      expect(prompt).not.toContain('long-running shell commands as background tasks'); // background → bash.md
      expect(prompt).not.toContain('maintain a `TodoList`'); // TodoList → todo-list.md
      expect(prompt).not.toContain('prefer entering Discuss mode first');
      expect(prompt).not.toContain('call `TaskList` to re-enumerate'); // compaction recovery → task-list.md
      // The dedicated-tool routing must name only universally-present tools (Read/Glob/Grep).
      // `nori-coder` has no Write/Edit/Bash, so naming them in a shared routing sentence
      // would dangle — that routing lives in bash.md, which ships with Bash.
      expect(prompt).not.toContain('`Write` / `Edit` to change files');
      expect(prompt).not.toContain('Keep `Bash` for genuine shell work');
    }

    const agentPrompt = DEFAULT_AGENT_PROFILES['agent']?.systemPrompt(promptContext) ?? '';
    expect(agentPrompt).toContain('`Glob` to find files by name'); // universal routing stays
    expect(agentPrompt).toContain('refuse a fixed set of well-known secret files'); // shared guard stays
  });

  it('keeps deprecated meeting instructions out of the task execution profile', () => {
    const prompt = DEFAULT_AGENT_PROFILES['task']?.systemPrompt(promptContext) ?? '';
    expect(prompt).toContain('Own the requested feature');
    expect(prompt).toContain('Do not organize meetings');
    expect(prompt).not.toContain('TeamDecide action=start');
    expect(prompt).not.toContain('silent parallel work');
  });

  it('keeps default task guidance out of deprecated meeting workflows', () => {
    const prompt = DEFAULT_AGENT_PROFILES['agent']?.systemPrompt(promptContext) ?? '';
    expect(prompt).toContain('Work directly by default');
    expect(prompt).not.toContain('Complex requests require Discuss first');
    expect(prompt).not.toContain('TeamDecide action=start');
  });

  it('keeps the department Chat guidance on member prompts only', () => {
    // Chat is a sibling-only channel: `main` has no siblings, so the guidance
    // lives in the member-only `team-agent.md`, not the shared contract.
    for (const name of BUNDLED) {
      const prompt = DEFAULT_AGENT_PROFILES[name]?.systemPrompt(promptContext) ?? '';
      expect(prompt).not.toContain('TeamChat');
    }
  });

});
