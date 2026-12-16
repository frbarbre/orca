import { describe, expect, it } from 'vitest'
import { cloneDefaultWorkspaceStatusRuleConfig } from './workspace-status-rule-config'
import {
  WORKSPACE_ACTION_SKILL_NAMES,
  buildWorkspaceActionSkills,
  listWorkspaceActionSkills
} from './workspace-action-skills'

const PR_DEFAULTS = { draft: true, useTemplate: false, prInstructions: 'Keep the title short.' }

function skillByName(skills: ReturnType<typeof buildWorkspaceActionSkills>, name: string): string {
  const skill = skills.find((entry) => entry.name === name)
  if (!skill) {
    throw new Error(`missing ${name}`)
  }
  return skill.content
}

describe('buildWorkspaceActionSkills', () => {
  it('writes one skill per action and review prompt', () => {
    const skills = buildWorkspaceActionSkills(cloneDefaultWorkspaceStatusRuleConfig(), PR_DEFAULTS)
    expect(skills.map((skill) => skill.name)).toEqual([...WORKSPACE_ACTION_SKILL_NAMES])
    for (const skill of skills) {
      expect(skill.content.startsWith(`---\nname: ${skill.name}\ndescription: `)).toBe(true)
    }
  })

  it('writes an overridden skill in place of the base one, filling in its prompt and agent', () => {
    const config = cloneDefaultWorkspaceStatusRuleConfig()
    config.reviewInbox.agent = 'codex'
    config.actionPrompts = { quickFix: 'Fix {{fix}} for {{linearIssue}}.' }
    config.skillOverrides = {
      'orca-quick-fix':
        '---\nname: orca-quick-fix\n---\n\nLaunch {{agent}} with --tag Mine and {{prompt}} Keep {{baseRef}}.'
    }
    const skills = buildWorkspaceActionSkills(config, PR_DEFAULTS)
    expect(skillByName(skills, 'orca-quick-fix')).toBe(
      '---\nname: orca-quick-fix\n---\n\nLaunch default with --tag Mine and Fix {{fix}} for {{linearIssue}}. Keep {{baseRef}}.'
    )
    expect(skillByName(skills, 'orca-quick-start')).toContain('--tag Handmade')
  })

  it('lists each skill with its base text and whether it is overridden', () => {
    const config = cloneDefaultWorkspaceStatusRuleConfig()
    config.skillOverrides = { 'orca-review-pr': 'Review with {{agent}}.' }
    const entries = listWorkspaceActionSkills(config, PR_DEFAULTS)
    const review = entries.find((entry) => entry.name === 'orca-review-pr')
    const createPr = entries.find((entry) => entry.name === 'orca-create-pr')
    expect(review).toMatchObject({ overridden: true, content: 'Review with default.' })
    expect(review?.base).toContain('# Review a pull request')
    expect(createPr).toMatchObject({ overridden: false })
    expect(createPr?.content).toBe(createPr?.base)
  })

  it('carries the edited prompt and launches the default agent in this worktree, not the review inbox one', () => {
    const config = cloneDefaultWorkspaceStatusRuleConfig()
    config.actionPrompts = { readyForReview: 'Polish #{{prNumber}} on {{branch}} then mark it.' }
    config.reviewInbox.agent = 'codex'
    const content = skillByName(
      buildWorkspaceActionSkills(config, PR_DEFAULTS),
      'orca-ready-for-review'
    )
    expect(content).toContain('Polish #{{prNumber}} on {{branch}} then mark it.')
    expect(content).toContain('`{{prNumber}}`')
    expect(content).toContain('`{{branch}}`')
    expect(content).not.toContain('`{{prTitle}}`')
    expect(content).toContain('orca agent launch --agent default --worktree active')
  })

  it('fills the source control PR settings into the Create PR prompt up front', () => {
    const content = skillByName(
      buildWorkspaceActionSkills(cloneDefaultWorkspaceStatusRuleConfig(), PR_DEFAULTS),
      'orca-create-pr'
    )
    expect(content).toContain('Create it as a draft with gh pr create.')
    expect(content).toContain('Do not use a pull request template.')
    expect(content).toContain('Keep the title short.')
    expect(content).not.toContain('{{draftMode}}')
  })

  it('files a Linear issue and hands the quick fix to an agent in a new Quick Fix worktree', () => {
    const config = cloneDefaultWorkspaceStatusRuleConfig()
    config.reviewInbox.agent = 'codex'
    const content = skillByName(buildWorkspaceActionSkills(config, PR_DEFAULTS), 'orca-quick-fix')
    expect(content).toContain('orca linear create --title <title>')
    expect(content).toContain(
      `orca worktree create --name <identifier> --linear-issue <identifier> --tag 'Quick Fix' --no-parent --agent default`
    )
    expect(content).toContain('its own Quick Fix-tagged worktree')
    expect(content).not.toContain('Handmade')
    expect(content).toContain('`{{fix}}`')
    expect(content).toContain('`{{linearIssue}}`')
    expect(content).toContain('gh pr merge')
    expect(content).toContain('--auto')
    expect(content).toContain('ready for review (not a draft)')
    expect(content).toContain('Keep the title short.')
    expect(content).not.toContain('{{templateRule}}')
  })

  it('files a Linear issue and hands the quick start to a Handmade worktree without auto-merge', () => {
    const config = cloneDefaultWorkspaceStatusRuleConfig()
    config.reviewInbox.agent = 'codex'
    const content = skillByName(buildWorkspaceActionSkills(config, PR_DEFAULTS), 'orca-quick-start')
    expect(content).toContain('orca linear create --title <title>')
    expect(content).toContain(
      'orca worktree create --name <identifier> --linear-issue <identifier> --tag Handmade --no-parent --agent default'
    )
    expect(content).toContain('`{{task}}`')
    expect(content).toContain('`{{linearIssue}}`')
    expect(content).toContain('ready for review (not a draft)')
    expect(content).toContain('Keep the title short.')
    expect(content).not.toContain('gh pr merge')
    expect(content).not.toContain('auto-merge')
  })

  it('checks a pull request out in a new worktree for both review prompts', () => {
    const config = cloneDefaultWorkspaceStatusRuleConfig()
    config.reviewInbox.rereviewPromptTemplate = 'Again: {{title}} since {{sinceCommit}}.'
    const skills = buildWorkspaceActionSkills(config, PR_DEFAULTS)
    const review = skillByName(skills, 'orca-review-pr')
    const rereview = skillByName(skills, 'orca-rereview-pr')
    expect(review).toContain(config.reviewInbox.promptTemplate)
    expect(rereview).toContain('Again: {{title}} since {{sinceCommit}}.')
    expect(rereview).toContain('`{{sinceCommit}}`')
    for (const content of [review, rereview]) {
      expect(content).toContain('orca worktree create')
      expect(content).toContain('--pr <number>')
      expect(content).toContain('orca agent launch --agent default --worktree id:<worktree.id>')
    }
  })

  it('reuses a worktree already linked to the pull request instead of creating another', () => {
    const skills = buildWorkspaceActionSkills(cloneDefaultWorkspaceStatusRuleConfig(), PR_DEFAULTS)
    for (const content of [
      skillByName(skills, 'orca-review-pr'),
      skillByName(skills, 'orca-rereview-pr')
    ]) {
      const lookup = content.indexOf('orca worktree list --repo path:')
      const create = content.indexOf('orca worktree create')
      expect(lookup).toBeGreaterThan(-1)
      expect(lookup).toBeLessThan(create)
      expect(content).toContain('.linkedPR == $n')
      expect(content).toContain('.provider == "github" and .type == "pr" and .number == $n')
      expect(content).toContain('git -C <worktree.path> merge --ff-only orca-review-<number>')
      expect(content).toContain('Only when no worktree matches')
    }
  })
})
