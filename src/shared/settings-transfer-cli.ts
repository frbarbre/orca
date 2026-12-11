import type { PromptEntry } from './prompt-definitions'

export type PromptCliAction =
  | { kind: 'prompts-list'; project?: string }
  | { kind: 'prompts-get'; key: string; project?: string }
  | { kind: 'prompts-set'; key: string; project?: string; text: string | null }

export type PromptCliResult = { prompts: PromptEntry[] } | { prompt: PromptEntry }

export type SettingsTransferCliAction =
  | { kind: 'export' }
  | { kind: 'import'; text: string }
  | PromptCliAction

export type SettingsTransferCliRequest = SettingsTransferCliAction & { requestId: string }

export type SettingsTransferCliResult = { text: string } | { summary: string } | PromptCliResult

export type SettingsTransferCliReply = { requestId: string } & (
  | SettingsTransferCliResult
  | { error: string }
)
