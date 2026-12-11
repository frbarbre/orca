import { ciTriageInstructions } from './ci-triage'
import type { GlobalSettings } from './global-settings-types'
import type { Repo } from './repo-types'
import {
  AI_ACTION_IDS,
  DEFAULT_SOURCE_CONTROL_ACTION_COMMAND_TEMPLATES,
  SOURCE_CONTROL_ACTION_IDS,
  resolveSourceControlActionCommandTemplate,
  setSourceControlActionDefault,
  type AiActionId,
  type SourceControlActionId
} from './source-control-ai-actions'
import { normalizeRepoSourceControlAiOverrides } from './source-control-ai-repo-settings'
import {
  normalizeWritableRepoSourceControlAiOverrides,
  toSourceControlAiRepoUpdate
} from './source-control-ai-recipe-save'
import { normalizeSourceControlAiSettings } from './source-control-ai-settings'
import type { TerminalAgentQuickCommand } from './terminal-quick-command-types'
import {
  WORKSPACE_ACTION_PROMPT_IDS,
  resolveWorkspaceActionPromptTemplate,
  type WorkspaceActionPromptId
} from './workspace-action-prompts'
import { SKILL_BY_ACTION_PROMPT } from './workspace-action-skills'
import {
  DEFAULT_REREVIEW_PROMPT_TEMPLATE,
  DEFAULT_REVIEW_PROMPT_TEMPLATE,
  type WorkspaceStatusRuleConfig
} from './workspace-status-rule-config'
import { DEFAULT_CONFLICT_PROMPT_TEMPLATE } from './workspace-status-rule-conflict-prompt'

export type PromptProject = { id: string; name: string }

export type PromptEntry = {
  key: string
  label: string
  skill?: string
  project?: PromptProject
  text: string
  customized: boolean
}

export type PromptRepo = Pick<Repo, 'id' | 'displayName' | 'path' | 'ciTriage' | 'sourceControlAi'>

export type PromptSources = {
  settings: Pick<GlobalSettings, 'sourceControlAi' | 'commitMessageAi' | 'terminalQuickCommands'>
  workspaceStatusRules: WorkspaceStatusRuleConfig
  repos: readonly PromptRepo[]
}

export type PromptEdit = {
  settings?: PromptSources['settings']
  workspaceStatusRules?: WorkspaceStatusRuleConfig
  repo?: {
    id: string
    patch: { ciTriage?: Repo['ciTriage']; sourceControlAi?: Repo['sourceControlAi'] | null }
  }
}

export type PromptLookup = { key: string; project?: string }

export type Failure = { ok: false; error: string }

export type PromptValue = { text: string; customized: boolean }

export type GlobalPrompt = {
  key: string
  label: string
  skill?: string
  maxLength?: number
  read: (sources: PromptSources) => PromptValue
  write: (sources: PromptSources, text: string | null) => PromptEdit | Failure
}

export type ProjectPrompt = {
  key: string
  label: string
  read: (sources: PromptSources, repo: PromptRepo) => PromptValue | Failure
  write: (sources: PromptSources, repo: PromptRepo, text: string | null) => PromptEdit | Failure
}

const MAX_RULE_PROMPT_LENGTH = 8000

const SOURCE_CONTROL_LABELS: Record<AiActionId, string> = {
  commitMessage: 'Commit message',
  pullRequest: 'Pull request details',
  branchName: 'Branch name',
  conversationName: 'Conversation name',
  fixCommitFailure: 'Commit failure fixes',
  fixPushFailure: 'Push failure fixes',
  fixChecks: 'Broken checks fixes',
  resolveConflicts: 'Conflict resolution',
  resolveComments: 'Review comment resolution'
}

function kebab(id: string): string {
  return id.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

export function fail(error: string): Failure {
  return { ok: false, error }
}

export function isFailure(value: PromptValue | PromptEdit | Failure): value is Failure {
  return 'ok' in value && value.ok === false
}

function withRules(sources: PromptSources, change: Partial<WorkspaceStatusRuleConfig>): PromptEdit {
  return { workspaceStatusRules: { ...sources.workspaceStatusRules, ...change } }
}

function actionPrompt(id: WorkspaceActionPromptId): GlobalPrompt {
  const spec = SKILL_BY_ACTION_PROMPT[id]
  return {
    key: `action.${kebab(id)}`,
    label: `Top bar › ${spec?.title ?? id}`,
    skill: spec?.name,
    maxLength: MAX_RULE_PROMPT_LENGTH,
    read: ({ workspaceStatusRules: rules }) => ({
      text: resolveWorkspaceActionPromptTemplate(rules.actionPrompts, id),
      customized: Boolean(rules.actionPrompts[id]?.trim())
    }),
    write: (sources, text) => {
      const actionPrompts = { ...sources.workspaceStatusRules.actionPrompts }
      if (text === null) {
        delete actionPrompts[id]
      } else {
        actionPrompts[id] = text
      }
      return withRules(sources, { actionPrompts })
    }
  }
}

function reviewPrompt(rereview: boolean): GlobalPrompt {
  const field = rereview ? 'rereviewPromptTemplate' : 'promptTemplate'
  const fallback = rereview ? DEFAULT_REREVIEW_PROMPT_TEMPLATE : DEFAULT_REVIEW_PROMPT_TEMPLATE
  return {
    key: rereview ? 'rereview' : 'review',
    label: rereview ? 'Review inbox › Re-review' : 'Review inbox › Review',
    skill: rereview ? 'orca-rereview-pr' : 'orca-review-pr',
    read: ({ workspaceStatusRules: rules }) => ({
      text: rules.reviewInbox[field],
      customized: rules.reviewInbox[field] !== fallback
    }),
    write: (sources, text) =>
      withRules(sources, {
        reviewInbox: { ...sources.workspaceStatusRules.reviewInbox, [field]: text ?? fallback }
      })
  }
}

const CONFLICT_PROMPT: GlobalPrompt = {
  key: 'conflicts',
  label: 'Pull request rules › Conflict agent',
  maxLength: MAX_RULE_PROMPT_LENGTH,
  read: ({ workspaceStatusRules: rules }) => ({
    text: rules.conflictPromptTemplate.trim() || DEFAULT_CONFLICT_PROMPT_TEMPLATE,
    customized: Boolean(rules.conflictPromptTemplate.trim())
  }),
  write: (sources, text) => withRules(sources, { conflictPromptTemplate: text ?? '' })
}

function globalSourceControlTemplate(sources: PromptSources, id: AiActionId): string {
  const { sourceControlAi, commitMessageAi } = sources.settings
  return resolveSourceControlActionCommandTemplate(
    normalizeSourceControlAiSettings(sourceControlAi, commitMessageAi).actions,
    id
  )
}

function globalSourceControlPrompt(id: AiActionId): GlobalPrompt {
  return {
    key: `source-control.${kebab(id)}`,
    label: `Source control › ${SOURCE_CONTROL_LABELS[id]}`,
    read: (sources) => {
      const text = globalSourceControlTemplate(sources, id)
      return { text, customized: text !== DEFAULT_SOURCE_CONTROL_ACTION_COMMAND_TEMPLATES[id] }
    },
    write: ({ settings }, text) => {
      const current = normalizeSourceControlAiSettings(
        settings.sourceControlAi,
        settings.commitMessageAi
      )
      // Why drop the legacy instructions: load-time migration re-applies them over a default template.
      const instructionsByOperation = Object.fromEntries(
        Object.entries(current.instructionsByOperation).filter(([operation]) => operation !== id)
      )
      return {
        settings: {
          sourceControlAi: {
            ...current,
            instructionsByOperation,
            actions: setSourceControlActionDefault(current.actions, id, {
              commandInputTemplate: text ?? DEFAULT_SOURCE_CONTROL_ACTION_COMMAND_TEMPLATES[id]
            })
          },
          ...(id === 'commitMessage' && settings.commitMessageAi?.customPrompt
            ? { commitMessageAi: { ...settings.commitMessageAi, customPrompt: '' } }
            : {})
        }
      }
    }
  }
}

function quickCommandPrompt(command: TerminalAgentQuickCommand): GlobalPrompt {
  return {
    key: command.id,
    label: `Quick command › ${command.label}`,
    read: () => ({ text: command.prompt, customized: true }),
    write: ({ settings }, text) => {
      if (text === null) {
        return fail(`${command.id} has no default to reset to; set a new prompt instead.`)
      }
      return {
        settings: {
          terminalQuickCommands: (settings.terminalQuickCommands ?? []).map((candidate) =>
            candidate.id === command.id && candidate.action === 'agent-prompt'
              ? { ...candidate, prompt: text }
              : candidate
          )
        }
      }
    }
  }
}

export function globalPrompts(sources: PromptSources): GlobalPrompt[] {
  const quickCommands = (sources.settings.terminalQuickCommands ?? []).filter(
    (command): command is TerminalAgentQuickCommand => command.action === 'agent-prompt'
  )
  return [
    ...WORKSPACE_ACTION_PROMPT_IDS.map(actionPrompt),
    reviewPrompt(false),
    reviewPrompt(true),
    CONFLICT_PROMPT,
    ...AI_ACTION_IDS.map(globalSourceControlPrompt),
    ...quickCommands.map(quickCommandPrompt)
  ]
}

function projectSourceControlPrompt(id: SourceControlActionId): ProjectPrompt {
  return {
    key: `source-control.${kebab(id)}`,
    label: `Source control › ${SOURCE_CONTROL_LABELS[id]}`,
    read: (sources, repo) => {
      const override = normalizeRepoSourceControlAiOverrides(repo.sourceControlAi)
        ?.actionOverrides?.[id]?.commandInputTemplate
      return typeof override === 'string'
        ? { text: override, customized: true }
        : { text: globalSourceControlTemplate(sources, id), customized: false }
    },
    write: (_sources, repo, text) => {
      const current = normalizeWritableRepoSourceControlAiOverrides(repo.sourceControlAi) ?? {}
      const actionOverrides = { ...current.actionOverrides }
      const existing: NonNullable<(typeof actionOverrides)[SourceControlActionId]> =
        actionOverrides[id] ?? {}
      const { commandInputTemplate: _replaced, ...rest } = existing
      if (text !== null) {
        actionOverrides[id] = { ...rest, commandInputTemplate: text }
      } else if (Object.keys(rest).length > 0) {
        actionOverrides[id] = rest
      } else {
        delete actionOverrides[id]
      }
      const instructionsByOperation = Object.fromEntries(
        Object.entries(current.instructionsByOperation ?? {}).filter(
          ([operation]) => operation !== id
        )
      )
      return {
        repo: {
          id: repo.id,
          patch: toSourceControlAiRepoUpdate({
            ...current,
            instructionsByOperation,
            actionOverrides
          })
        }
      }
    }
  }
}

function ciTriageOff(repo: PromptRepo): Failure {
  return fail(`CI triage is off for ${repo.displayName}; turn it on in its project settings first.`)
}

export const CI_TRIAGE_PROMPT: ProjectPrompt = {
  key: 'ci-triage',
  label: 'CI triage',
  read: (_sources, repo) =>
    repo.ciTriage
      ? { text: ciTriageInstructions(repo.ciTriage), customized: Boolean(repo.ciTriage.prompt) }
      : ciTriageOff(repo),
  write: (_sources, repo, text) => {
    if (!repo.ciTriage) {
      return ciTriageOff(repo)
    }
    const { prompt: _replaced, ...rest } = repo.ciTriage
    return {
      repo: { id: repo.id, patch: { ciTriage: text === null ? rest : { ...rest, prompt: text } } }
    }
  }
}

export const PROJECT_PROMPTS: readonly ProjectPrompt[] = [
  ...SOURCE_CONTROL_ACTION_IDS.map(projectSourceControlPrompt),
  CI_TRIAGE_PROMPT
]
