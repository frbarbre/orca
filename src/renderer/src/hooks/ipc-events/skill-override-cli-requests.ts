import { useAppStore } from '@/store'
import {
  resolveSourceControlAiInstructions,
  resolveSourceControlAiPrCreationDefaults
} from '../../../../shared/source-control-ai'
import type {
  SkillOverrideCliAction,
  SkillOverrideCliResult,
  SkillOverrideEntry
} from '../../../../shared/settings-transfer-cli'
import {
  WORKSPACE_ACTION_SKILL_NAMES,
  listWorkspaceActionSkills,
  type WorkspaceActionSkillName
} from '../../../../shared/workspace-action-skills'

function resolveName(name: string): WorkspaceActionSkillName {
  const bare = name.replace(/^\//, '')
  const known = WORKSPACE_ACTION_SKILL_NAMES.find((candidate) => candidate === bare)
  if (!known) {
    throw new Error(
      `Orca does not write a skill named ${name}. Its skills are ${WORKSPACE_ACTION_SKILL_NAMES.join(', ')}.`
    )
  }
  return known
}

function listEntries(): SkillOverrideEntry[] {
  const { settings, workspaceStatusRules } = useAppStore.getState()
  if (!settings) {
    throw new Error('Orca has not loaded its settings yet; try again in a moment.')
  }
  const prDefaults = resolveSourceControlAiPrCreationDefaults({ settings })
  const skills = listWorkspaceActionSkills(workspaceStatusRules, {
    draft: prDefaults.draft,
    useTemplate: prDefaults.useTemplate,
    prInstructions: resolveSourceControlAiInstructions({ settings, operation: 'pullRequest' })
  })
  return skills.map((skill) => ({
    ...skill,
    override: workspaceStatusRules.skillOverrides[skill.name] ?? null
  }))
}

function setOverride(name: WorkspaceActionSkillName, text: string | null): void {
  const { workspaceStatusRules, setWorkspaceStatusRules } = useAppStore.getState()
  const { [name]: _replaced, ...rest } = workspaceStatusRules.skillOverrides
  setWorkspaceStatusRules({
    ...workspaceStatusRules,
    skillOverrides: text?.trim() ? { ...rest, [name]: text } : rest
  })
}

export async function answerSkillOverrideCliRequest(
  action: SkillOverrideCliAction
): Promise<SkillOverrideCliResult> {
  if (action.kind === 'skill-overrides-list') {
    return { skills: listEntries() }
  }
  const name = resolveName(action.name)
  if (action.kind === 'skill-overrides-set') {
    setOverride(name, action.text)
  }
  const skill = listEntries().find((entry) => entry.name === name)
  if (!skill) {
    throw new Error(`Orca did not build ${name}.`)
  }
  return { skill }
}
