import { useAppStore } from '@/store'
import { getRepoExecutionHostId } from '../../../../shared/execution-host'
import { getPrompt, listPrompts, planPromptEdit } from '../../../../shared/prompt-catalog'
import type { PromptEdit, PromptSources } from '../../../../shared/prompt-definitions'
import type { PromptCliAction, PromptCliResult } from '../../../../shared/settings-transfer-cli'

function readPromptSources(): PromptSources {
  const { settings, workspaceStatusRules, repos } = useAppStore.getState()
  if (!settings) {
    throw new Error('Orca has not loaded its settings yet; try again in a moment.')
  }
  return { settings, workspaceStatusRules, repos }
}

async function applyPromptEdit(edit: PromptEdit): Promise<void> {
  const state = useAppStore.getState()
  if (edit.settings) {
    await state.updateSettingsOrThrow(edit.settings)
  }
  if (edit.workspaceStatusRules) {
    state.setWorkspaceStatusRules(edit.workspaceStatusRules)
  }
  if (edit.repo) {
    const target = edit.repo
    const repo = state.repos.find((candidate) => candidate.id === target.id)
    const saved =
      repo !== undefined &&
      (await state.updateRepo(repo.id, target.patch, { hostId: getRepoExecutionHostId(repo) }))
    if (!saved) {
      throw new Error(`Could not save the project settings of ${repo?.displayName ?? target.id}.`)
    }
  }
}

export async function answerPromptCliRequest(action: PromptCliAction): Promise<PromptCliResult> {
  if (action.kind === 'prompts-list') {
    const listed = listPrompts(readPromptSources(), { project: action.project })
    if (!Array.isArray(listed)) {
      throw new Error(listed.error)
    }
    return { prompts: listed }
  }
  const lookup = { key: action.key, project: action.project }
  if (action.kind === 'prompts-set') {
    const planned = planPromptEdit(readPromptSources(), { ...lookup, text: action.text })
    if (!planned.ok) {
      throw new Error(planned.error)
    }
    await applyPromptEdit(planned.edit)
  }
  const found = getPrompt(readPromptSources(), lookup)
  if (!found.ok) {
    throw new Error(found.error)
  }
  return { prompt: found.prompt }
}
