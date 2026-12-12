import type { PromptEntry } from './prompt-definitions'

export type PromptCliAction =
  | { kind: 'prompts-list'; project?: string }
  | { kind: 'prompts-get'; key: string; project?: string }
  | { kind: 'prompts-set'; key: string; project?: string; text: string | null }

export type PromptCliResult = { prompts: PromptEntry[] } | { prompt: PromptEntry }

export type SkillOverrideEntry = {
  name: string
  overridden: boolean
  override: string | null
  base: string
  content: string
}

export type SkillOverrideCliAction =
  | { kind: 'skill-overrides-list' }
  | { kind: 'skill-overrides-get'; name: string }
  | { kind: 'skill-overrides-set'; name: string; text: string | null }

export type SkillOverrideCliResult =
  | { skills: SkillOverrideEntry[] }
  | { skill: SkillOverrideEntry }

export type SettingsTransferCliAction =
  | { kind: 'export' }
  | { kind: 'import'; text: string }
  | PromptCliAction
  | SkillOverrideCliAction

export type SettingsTransferCliRequest = SettingsTransferCliAction & { requestId: string }

export type SettingsTransferCliResult =
  | { text: string }
  | { summary: string }
  | PromptCliResult
  | SkillOverrideCliResult

export type SettingsTransferCliReply = { requestId: string } & (
  | SettingsTransferCliResult
  | { error: string }
)
