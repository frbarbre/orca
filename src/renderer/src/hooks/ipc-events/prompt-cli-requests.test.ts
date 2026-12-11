import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cloneDefaultWorkspaceStatusRuleConfig } from '../../../../shared/workspace-status-rule-config'

const store = vi.hoisted(() => ({
  state: {} as Record<string, unknown>
}))
vi.mock('@/store', () => ({ useAppStore: { getState: () => store.state } }))

import { answerPromptCliRequest } from './prompt-cli-requests'

const setWorkspaceStatusRules = vi.fn((rules: unknown) => {
  store.state.workspaceStatusRules = rules
})
const updateSettingsOrThrow = vi.fn(async () => {})
const updateRepo = vi.fn(async () => true)

describe('prompt CLI requests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    store.state = {
      settings: {},
      workspaceStatusRules: cloneDefaultWorkspaceStatusRuleConfig(),
      repos: [
        { id: 'repo-1', displayName: 'flowbase', path: '/code/flowbase', connectionId: null }
      ],
      setWorkspaceStatusRules,
      updateSettingsOrThrow,
      updateRepo
    }
  })

  it('sets a skill prompt in the store and answers with the saved prompt', async () => {
    const result = await answerPromptCliRequest({
      kind: 'prompts-set',
      key: 'orca-commit-and-push',
      text: 'Commit it.'
    })

    expect(setWorkspaceStatusRules).toHaveBeenCalledOnce()
    expect(result).toMatchObject({
      prompt: { key: 'action.commit-and-push', text: 'Commit it.', customized: true }
    })
  })

  it('writes a project prompt to that project on its own host', async () => {
    await answerPromptCliRequest({
      kind: 'prompts-set',
      key: 'source-control.fix-checks',
      project: 'flowbase',
      text: 'Fix it.\n\n{basePrompt}'
    })

    expect(updateRepo).toHaveBeenCalledWith(
      'repo-1',
      {
        sourceControlAi: {
          actionOverrides: { fixChecks: { commandInputTemplate: 'Fix it.\n\n{basePrompt}' } }
        }
      },
      { hostId: 'local' }
    )
  })

  it('writes global prompts through settings', async () => {
    await answerPromptCliRequest({
      kind: 'prompts-set',
      key: 'source-control.pull-request',
      text: 'Draft.\n\n{basePrompt}'
    })

    expect(updateSettingsOrThrow).toHaveBeenCalledWith({
      sourceControlAi: expect.objectContaining({
        actions: expect.objectContaining({
          pullRequest: expect.objectContaining({ commandInputTemplate: 'Draft.\n\n{basePrompt}' })
        })
      })
    })
  })

  it('answers a list and a lookup without changing anything', async () => {
    const listed = await answerPromptCliRequest({ kind: 'prompts-list' })
    expect('prompts' in listed && listed.prompts.length).toBeGreaterThan(10)

    await expect(answerPromptCliRequest({ kind: 'prompts-get', key: 'nope' })).rejects.toThrow(
      'No prompt is called "nope"'
    )
    expect(setWorkspaceStatusRules).not.toHaveBeenCalled()
  })
})
