import { describe, expect, it } from 'vitest';

import {
  decideNoriWorkflowGate,
  hasNoriBugHuntIntent,
  resolveNoriWorkflowConfig,
  type NoriWorkflowActivity,
} from '../../src/agent/nori-workflow';

const emptyActivity: NoriWorkflowActivity = {
  filesCreated: 0,
  filesModified: 0,
  testFilesCreated: 0,
  shellCommandCount: 0,
  verificationCommandCount: 0,
  delegationCount: 0,
  userPromptText: '',
};

describe('Nori workflow gate', () => {
  it('resolves executable workflow flags from nori.yaml style config', () => {
    const config = resolveNoriWorkflowConfig({
      workflow: {
        review: {
          suggestion_threshold: 3,
          required_threshold: 8,
          max_gate_continuations: 4,
        },
      },
      phases: [
        {
          name: 'implement',
          steps: [{ handler: 'nori_memory_search' }],
        },
      ],
      rules: {
        require_analysis_note: true,
        require_decision_note: true,
        require_pattern_note: true,
      },
    });

    expect(config).toMatchObject({
      reviewSuggestionThreshold: 3,
      reviewRequiredThreshold: 8,
      maxReviewGateContinuations: 4,
      bugHuntDelegationRequired: false,
    });
  });

  it('does not require team delegation for bug hunts by default', () => {
    const config = resolveNoriWorkflowConfig({});
    if (config === undefined) throw new Error('Expected workflow configuration.');
    const decision = decideNoriWorkflowGate(config, {
      ...emptyActivity,
      userPromptText: '帮我排查这个功能的 bug',
    });

    expect(config.bugHuntDelegationRequired).toBe(false);
    expect(decision).toBeUndefined();
  });

  it('forces Team delegation for bug hunt intent before ordinary review scoring', () => {
    const decision = decideNoriWorkflowGate(
      {
        reviewSuggestionThreshold: 4,
        reviewRequiredThreshold: 7,
        maxReviewGateContinuations: 2,
        bugHuntDelegationRequired: true,
      },
      {
        ...emptyActivity,
        filesCreated: 3,
        userPromptText: '帮我找 bug，排查渲染管线黑屏',
      },
    );

    expect(decision).toMatchObject({
      kind: 'bug_hunt_delegation',
      phase: 'review',
      mode: 'required',
      requiredTool: 'TeamAssign',
    });
  });

  it('does not force bug hunt delegation after a TeamAssign call already happened', () => {
    const decision = decideNoriWorkflowGate(
      {
        reviewSuggestionThreshold: 4,
        reviewRequiredThreshold: 7,
        maxReviewGateContinuations: 2,
        bugHuntDelegationRequired: true,
      },
      {
        ...emptyActivity,
        delegationCount: 1,
        userPromptText: '找 bug 并 review',
      },
    );

    expect(decision).toBeUndefined();
  });

  it('recognizes Chinese and English bug-hunt wording', () => {
    expect(hasNoriBugHuntIntent('diagnose the failing tests')).toBe(true);
    expect(hasNoriBugHuntIntent('帮我排查权限配置问题')).toBe(true);
    expect(hasNoriBugHuntIntent('实现一个按钮')).toBe(false);
  });
});
