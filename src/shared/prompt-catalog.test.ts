import { describe, expect, it } from 'vitest'
import { getPrompt, listPrompts as listOrFail, planPromptEdit } from './prompt-catalog'
import type { PromptEdit, PromptEntry, PromptSources } from './prompt-definitions'
import { DEFAULT_WORKSPACE_ACTION_PROMPTS } from './workspace-action-prompts'
import { WORKSPACE_ACTION_SKILL_NAMES } from './workspace-action-skills'
import { DEFAULT_CI_TRIAGE_INSTRUCTIONS } from './ci-triage'
import {
  cloneDefaultWorkspaceStatusRuleConfig,
  DEFAULT_REVIEW_PROMPT_TEMPLATE
} from './workspace-status-rule-config'
import { DEFAULT_CONFLICT_PROMPT_TEMPLATE } from './workspace-status-rule-conflict-prompt'

function sources(overrides: Partial<PromptSources> = {}): PromptSources {
  return {
    settings: {},
    workspaceStatusRules: cloneDefaultWorkspaceStatusRuleConfig(),
    repos: [
      { id: 'repo-1', displayName: 'flowbase', path: '/code/flowbase' },
      { id: 'repo-2', displayName: 'orca', path: '/code/orca', ciTriage: {} }
    ],
    ...overrides
  }
}

function apply(current: PromptSources, edit: PromptEdit): PromptSources {
  return {
    settings: { ...current.settings, ...edit.settings },
    workspaceStatusRules: edit.workspaceStatusRules ?? current.workspaceStatusRules,
    repos: current.repos.map((repo) => {
      const target = edit.repo
      if (!target || repo.id !== target.id) {
        return repo
      }
      const { sourceControlAi, ...rest } = target.patch
      return {
        ...repo,
        ...rest,
        ...(sourceControlAi !== undefined ? { sourceControlAi: sourceControlAi ?? undefined } : {})
      }
    })
  }
}

function edit(
  current: PromptSources,
  request: { key: string; project?: string; text: string | null }
): PromptSources {
  const planned = planPromptEdit(current, request)
  if (!planned.ok) {
    throw new Error(planned.error)
  }
  return apply(current, planned.edit)
}

function listPrompts(current: PromptSources, filter: { project?: string }): PromptEntry[] {
  const listed = listOrFail(current, filter)
  if (!Array.isArray(listed)) {
    throw new Error(listed.error)
  }
  return listed
}

function text(current: PromptSources, key: string, project?: string): string {
  const found = getPrompt(current, { key, project })
  if (!found.ok) {
    throw new Error(found.error)
  }
  return found.prompt.text
}

describe('prompt catalog', () => {
  it('lists the top bar, review, conflict and source control prompts with their defaults', () => {
    const prompts = listPrompts(sources(), {})
    const byKey = new Map(prompts.map((prompt) => [prompt.key, prompt]))

    expect(byKey.get('action.create-pull-request')).toMatchObject({
      text: DEFAULT_WORKSPACE_ACTION_PROMPTS.createPullRequest,
      customized: false,
      skill: 'orca-create-pr'
    })
    expect(byKey.get('review')).toMatchObject({
      text: DEFAULT_REVIEW_PROMPT_TEMPLATE,
      skill: 'orca-review-pr'
    })
    expect(byKey.get('rereview')?.skill).toBe('orca-rereview-pr')
    expect(byKey.get('conflicts')?.text).toBe(DEFAULT_CONFLICT_PROMPT_TEMPLATE)
    expect(byKey.get('source-control.resolve-comments')?.text).toBe('{basePrompt}')
    expect(byKey.get('source-control.conversation-name')).toBeDefined()
  })

  it('lists a project-only prompt only for projects where it is on, unless a project is named', () => {
    const all = listPrompts(sources(), {})
    expect(all.filter((prompt) => prompt.key === 'ci-triage').map((p) => p.project?.name)).toEqual([
      'orca'
    ])
    expect(all.some((prompt) => prompt.project && prompt.key.startsWith('source-control.'))).toBe(
      false
    )

    const flowbase = listPrompts(sources(), { project: 'flowbase' })
    expect(
      flowbase.find((prompt) => prompt.key === 'source-control.resolve-comments' && prompt.project)
    ).toMatchObject({ project: { id: 'repo-1', name: 'flowbase' }, customized: false })
  })

  it('edits a top bar prompt by its skill name and resets it to the default', () => {
    const edited = edit(sources(), { key: '/orca-create-pr', text: 'Open it as a draft.' })
    expect(edited.workspaceStatusRules.actionPrompts.createPullRequest).toBe('Open it as a draft.')
    expect(getPrompt(edited, { key: 'action.create-pull-request' })).toMatchObject({
      ok: true,
      prompt: { customized: true, skill: 'orca-create-pr' }
    })

    const reset = edit(edited, { key: 'orca-create-pr', text: null })
    expect(reset.workspaceStatusRules.actionPrompts.createPullRequest).toBeUndefined()
    expect(text(reset, 'action.create-pull-request')).toBe(
      DEFAULT_WORKSPACE_ACTION_PROMPTS.createPullRequest
    )
  })

  it('reaches the prompt behind every generated skill by its skill name', () => {
    for (const skill of WORKSPACE_ACTION_SKILL_NAMES) {
      expect(getPrompt(sources(), { key: skill })).toMatchObject({ ok: true, prompt: { skill } })
    }
  })

  it('edits the review and conflict prompts', () => {
    let current = edit(sources(), { key: 'orca-review-pr', text: 'Look at the UI.' })
    current = edit(current, { key: 'conflicts', text: 'Rebase onto {{baseRef}}.' })
    expect(current.workspaceStatusRules.reviewInbox.promptTemplate).toBe('Look at the UI.')
    expect(current.workspaceStatusRules.conflictPromptTemplate).toBe('Rebase onto {{baseRef}}.')

    current = edit(current, { key: 'review', text: null })
    current = edit(current, { key: 'conflicts', text: null })
    expect(text(current, 'review')).toBe(DEFAULT_REVIEW_PROMPT_TEMPLATE)
    expect(current.workspaceStatusRules.conflictPromptTemplate).toBe('')
  })

  it('edits a global source control prompt and resets it past a legacy commit prompt', () => {
    const legacy = sources({
      settings: {
        commitMessageAi: {
          enabled: true,
          agentId: 'claude',
          selectedModelByAgent: {},
          selectedThinkingByModel: {},
          customPrompt: 'Be concise',
          customAgentCommand: ''
        }
      }
    })
    expect(text(legacy, 'source-control.commit-message')).not.toBe('{basePrompt}')

    const set = edit(legacy, {
      key: 'source-control.commit-message',
      text: 'Short.\n\n{basePrompt}'
    })
    expect(text(set, 'source-control.commit-message')).toBe('Short.\n\n{basePrompt}')

    const reset = edit(set, { key: 'source-control.commit-message', text: null })
    expect(text(reset, 'source-control.commit-message')).toBe('{basePrompt}')
  })

  it('overrides a source control prompt for one project and falls back to global on reset', () => {
    let current = edit(sources(), {
      key: 'source-control.resolve-comments',
      text: 'Global {basePrompt}'
    })
    current = edit(current, {
      key: 'source-control.resolve-comments',
      project: 'flowbase',
      text: 'Never reply on GitHub.\n\n{basePrompt}'
    })
    expect(text(current, 'source-control.resolve-comments', 'flowbase')).toBe(
      'Never reply on GitHub.\n\n{basePrompt}'
    )
    expect(text(current, 'source-control.resolve-comments', 'orca')).toBe('Global {basePrompt}')
    expect(
      listPrompts(current, {}).some(
        (prompt) => prompt.key === 'source-control.resolve-comments' && prompt.project
      )
    ).toBe(true)

    current = edit(current, {
      key: 'source-control.resolve-comments',
      project: 'repo-1',
      text: null
    })
    expect(text(current, 'source-control.resolve-comments', 'flowbase')).toBe('Global {basePrompt}')
    expect(current.repos[0]?.sourceControlAi).toBeUndefined()
  })

  it('edits CI triage only where it is on', () => {
    const current = edit(sources(), { key: 'ci-triage', project: 'orca', text: 'Rerun flakes.' })
    expect(current.repos[1]?.ciTriage).toEqual({ prompt: 'Rerun flakes.' })
    expect(
      text(edit(current, { key: 'ci-triage', project: 'orca', text: null }), 'ci-triage', 'orca')
    ).toBe(DEFAULT_CI_TRIAGE_INSTRUCTIONS)

    expect(
      planPromptEdit(sources(), { key: 'ci-triage', project: 'flowbase', text: 'x' })
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining('CI triage is off')
    })
    expect(planPromptEdit(sources(), { key: 'ci-triage', text: 'x' })).toMatchObject({
      ok: false,
      error: expect.stringContaining('--project')
    })
  })

  it('edits the prompt of an agent quick command', () => {
    const current = edit(
      sources({
        settings: {
          terminalQuickCommands: [
            {
              id: 'quick-command-1',
              label: 'Plan',
              action: 'agent-prompt',
              agent: 'claude',
              prompt: 'Plan it.'
            },
            { id: 'quick-command-2', label: 'Run', command: 'pnpm dev', appendEnter: true }
          ]
        }
      }),
      { key: 'quick-command-1', text: 'Plan it first.' }
    )
    expect(text(current, 'quick-command-1')).toBe('Plan it first.')
    expect(getPrompt(current, { key: 'quick-command-2' }).ok).toBe(false)
  })

  it('refuses unknown keys, unknown or ambiguous projects and empty text', () => {
    expect(planPromptEdit(sources(), { key: 'nope', text: 'x' })).toMatchObject({ ok: false })
    expect(
      planPromptEdit(sources(), { key: 'source-control.fix-checks', project: 'missing', text: 'x' })
    ).toMatchObject({ ok: false, error: expect.stringContaining('missing') })
    const twins = sources({
      repos: [
        { id: 'a', displayName: 'orca', path: '/a' },
        { id: 'b', displayName: 'orca', path: '/b' }
      ]
    })
    expect(
      planPromptEdit(twins, { key: 'source-control.fix-checks', project: 'orca', text: 'x' })
    ).toMatchObject({ ok: false, error: expect.stringContaining('a, b') })
    expect(planPromptEdit(sources(), { key: 'review', text: '  ' })).toMatchObject({ ok: false })
  })
})
