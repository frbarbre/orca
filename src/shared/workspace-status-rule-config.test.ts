import { describe, expect, it } from 'vitest'
import {
  cloneDefaultWorkspaceStatusRuleConfig,
  normalizeWorkspaceStatusRuleConfig
} from './workspace-status-rule-config'

describe('the reviewing view', () => {
  it('opens a review in Chat UI unless chosen otherwise', () => {
    expect(cloneDefaultWorkspaceStatusRuleConfig().reviewInbox.view).toBe('chat')
  })

  it.each(['chat', 'terminal', 'claude-web', 'default'] as const)('keeps %s', (view) => {
    const defaults = cloneDefaultWorkspaceStatusRuleConfig()
    const config = normalizeWorkspaceStatusRuleConfig({
      ...defaults,
      reviewInbox: { ...defaults.reviewInbox, view }
    })
    expect(config.reviewInbox.view).toBe(view)
  })

  it('falls back to Chat UI for an unknown value', () => {
    const defaults = cloneDefaultWorkspaceStatusRuleConfig()
    const config = normalizeWorkspaceStatusRuleConfig({
      ...defaults,
      reviewInbox: { ...defaults.reviewInbox, view: 'sideways' }
    })
    expect(config.reviewInbox.view).toBe('chat')
  })
})

describe('the conflict prompt template', () => {
  it('is empty, meaning the built-in prompt, until edited', () => {
    expect(cloneDefaultWorkspaceStatusRuleConfig().conflictPromptTemplate).toBe('')
  })

  it('keeps an edited template and drops a non-string one', () => {
    const defaults = cloneDefaultWorkspaceStatusRuleConfig()
    expect(
      normalizeWorkspaceStatusRuleConfig({
        ...defaults,
        conflictPromptTemplate: 'Merge {{baseRef}}'
      }).conflictPromptTemplate
    ).toBe('Merge {{baseRef}}')
    expect(
      normalizeWorkspaceStatusRuleConfig({ ...defaults, conflictPromptTemplate: 7 })
        .conflictPromptTemplate
    ).toBe('')
  })
})

describe('skill overrides', () => {
  it('has none until one is set', () => {
    expect(cloneDefaultWorkspaceStatusRuleConfig().skillOverrides).toEqual({})
  })

  it('keeps overrides of Orca skills and drops unknown, blank or non-string ones', () => {
    const config = normalizeWorkspaceStatusRuleConfig({
      ...cloneDefaultWorkspaceStatusRuleConfig(),
      skillOverrides: {
        'orca-quick-fix': '# Mine\n\n{{prompt}}',
        'orca-create-pr': '   ',
        'orca-review-pr': 3,
        'someone-elses-skill': '# Not ours'
      }
    })
    expect(config.skillOverrides).toEqual({ 'orca-quick-fix': '# Mine\n\n{{prompt}}' })
  })
})

describe('normalizeWorkspaceStatusRuleConfig', () => {
  it('keeps the command to run when a pull request enters Review, trimmed', () => {
    const config = normalizeWorkspaceStatusRuleConfig({
      ...cloneDefaultWorkspaceStatusRuleConfig(),
      reviewEnteredCommand: '  mise run bd  '
    })
    expect(config.reviewEnteredCommand).toBe('mise run bd')
  })

  it('has no Review command by default or for a non-string value', () => {
    expect(cloneDefaultWorkspaceStatusRuleConfig().reviewEnteredCommand).toBe('')
    expect(
      normalizeWorkspaceStatusRuleConfig({
        ...cloneDefaultWorkspaceStatusRuleConfig(),
        reviewEnteredCommand: 42
      }).reviewEnteredCommand
    ).toBe('')
  })

  it('discards a ledger written before the seeding step was removed', () => {
    const config = normalizeWorkspaceStatusRuleConfig({
      ...cloneDefaultWorkspaceStatusRuleConfig(),
      handledPullRequests: ['flowbasedk/flowbase#3170'],
      ledgerVersion: undefined
    })

    expect(config.handledPullRequests).toEqual([])
  })

  it('keeps a ledger written by this version', () => {
    const config = normalizeWorkspaceStatusRuleConfig({
      ...cloneDefaultWorkspaceStatusRuleConfig(),
      handledPullRequests: ['flowbasedk/flowbase#3170']
    })

    expect(config.handledPullRequests).toEqual(['flowbasedk/flowbase#3170'])
  })

  it('stamps the ledger version on a fresh config', () => {
    expect(normalizeWorkspaceStatusRuleConfig({}).ledgerVersion).toBe(1)
  })

  it('ignores the removed seeded flag and agent without losing the rest', () => {
    const config = normalizeWorkspaceStatusRuleConfig({
      ...cloneDefaultWorkspaceStatusRuleConfig(),
      reviewInbox: { enabled: true, agent: 'claude', promptTemplate: 'x', seeded: true }
    })

    expect(config.reviewInbox.enabled).toBe(true)
    expect('seeded' in config.reviewInbox).toBe(false)
    expect('agent' in config.reviewInbox).toBe(false)
  })

  it('keeps the new-workspace column with the time it was chosen', () => {
    const config = normalizeWorkspaceStatusRuleConfig({
      newWorkspaceStatus: ' todo ',
      newWorkspaceStatusSince: 1_700_000_000_000
    })

    expect(config.newWorkspaceStatus).toBe('todo')
    expect(config.newWorkspaceStatusSince).toBe(1_700_000_000_000)
  })

  it('keeps the hold column, and has none until one is chosen', () => {
    expect(normalizeWorkspaceStatusRuleConfig({ holdStatus: ' on-hold ' }).holdStatus).toBe(
      'on-hold'
    )
    expect(normalizeWorkspaceStatusRuleConfig({ holdStatus: '' }).holdStatus).toBeNull()
    expect(normalizeWorkspaceStatusRuleConfig({}).holdStatus).toBeNull()
  })

  it('clears the new-workspace time when no column is chosen', () => {
    const config = normalizeWorkspaceStatusRuleConfig({
      newWorkspaceStatus: '',
      newWorkspaceStatusSince: 1_700_000_000_000
    })

    expect(config.newWorkspaceStatus).toBeNull()
    expect(config.newWorkspaceStatusSince).toBeNull()
  })

  it('keeps the self-review label, falling back to the agent label', () => {
    expect(normalizeWorkspaceStatusRuleConfig({ selfReviewLabel: ' self ' }).selfReviewLabel).toBe(
      'self'
    )
    expect(normalizeWorkspaceStatusRuleConfig({ selfReviewLabel: '' }).selfReviewLabel).toBe(
      'reviewed-by-flowbase-agent'
    )
    expect(normalizeWorkspaceStatusRuleConfig({}).selfReviewLabel).toBe(
      'reviewed-by-flowbase-agent'
    )
  })

  it('keeps a self-review column mapping', () => {
    const config = normalizeWorkspaceStatusRuleConfig({
      statusByCondition: { 'self-review': 'self' }
    })

    expect(config.statusByCondition['self-review']).toBe('self')
  })
})
