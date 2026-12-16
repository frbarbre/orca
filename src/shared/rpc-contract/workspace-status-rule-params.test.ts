import { describe, expect, it } from 'vitest'
import { cloneDefaultWorkspaceStatusRuleConfig } from '../workspace-status-rule-config'
import { WorkspaceStatusRules } from './workspace-status-rule-params'

describe('WorkspaceStatusRules', () => {
  it('accepts the rules the app saves, which carry no review agent', () => {
    expect(WorkspaceStatusRules.safeParse(cloneDefaultWorkspaceStatusRuleConfig()).success).toBe(
      true
    )
  })
})
