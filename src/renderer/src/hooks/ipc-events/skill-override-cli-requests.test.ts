import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cloneDefaultWorkspaceStatusRuleConfig } from '../../../../shared/workspace-status-rule-config'

const store = vi.hoisted(() => ({
  state: {} as Record<string, unknown>
}))
vi.mock('@/store', () => ({ useAppStore: { getState: () => store.state } }))

import { answerSkillOverrideCliRequest } from './skill-override-cli-requests'

const setWorkspaceStatusRules = vi.fn((rules: unknown) => {
  store.state.workspaceStatusRules = rules
})

describe('skill override CLI requests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    store.state = {
      settings: {},
      workspaceStatusRules: cloneDefaultWorkspaceStatusRuleConfig(),
      setWorkspaceStatusRules
    }
  })

  it('stores an override and answers with the skill it now writes', async () => {
    const result = await answerSkillOverrideCliRequest({
      kind: 'skill-overrides-set',
      name: '/orca-quick-fix',
      text: '# Mine\n\nLaunch {{agent}}.'
    })

    expect(setWorkspaceStatusRules).toHaveBeenCalledWith(
      expect.objectContaining({
        skillOverrides: { 'orca-quick-fix': '# Mine\n\nLaunch {{agent}}.' }
      })
    )
    expect(result).toMatchObject({
      skill: {
        name: 'orca-quick-fix',
        overridden: true,
        override: '# Mine\n\nLaunch {{agent}}.',
        content: '# Mine\n\nLaunch default.'
      }
    })
  })

  it('removes the override on reset so the base skill is written again', async () => {
    store.state.workspaceStatusRules = {
      ...cloneDefaultWorkspaceStatusRuleConfig(),
      skillOverrides: { 'orca-create-pr': '# Mine' }
    }

    const result = await answerSkillOverrideCliRequest({
      kind: 'skill-overrides-set',
      name: 'orca-create-pr',
      text: null
    })

    expect(setWorkspaceStatusRules).toHaveBeenCalledWith(
      expect.objectContaining({ skillOverrides: {} })
    )
    expect(result).toMatchObject({
      skill: { name: 'orca-create-pr', overridden: false, override: null }
    })
  })

  it('lists every Orca skill and looks one up without changing anything', async () => {
    const listed = await answerSkillOverrideCliRequest({ kind: 'skill-overrides-list' })
    const found = await answerSkillOverrideCliRequest({
      kind: 'skill-overrides-get',
      name: 'orca-review-pr'
    })

    expect('skills' in listed && listed.skills.map((skill) => skill.name)).toContain(
      'orca-quick-start'
    )
    expect(found).toMatchObject({ skill: { name: 'orca-review-pr', overridden: false } })
    expect('skill' in found && found.skill.base).toContain('# Review a pull request')
    expect(setWorkspaceStatusRules).not.toHaveBeenCalled()
  })

  it('refuses a skill Orca does not write', async () => {
    await expect(
      answerSkillOverrideCliRequest({ kind: 'skill-overrides-get', name: 'orca-cli' })
    ).rejects.toThrow(/orca-quick-fix/)
  })
})
