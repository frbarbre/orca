import { z } from 'zod'

const MAX_SETTINGS_TRANSFER_BYTES = 5 * 1024 * 1024

export const SettingsTransferImport = z.object({
  text: z.string().min(1).max(MAX_SETTINGS_TRANSFER_BYTES)
})

const MAX_PROMPT_CHARACTERS = 100_000

export const PromptList = z.object({ project: z.string().min(1).optional() })

export const PromptGet = z.object({
  key: z.string().min(1),
  project: z.string().min(1).optional()
})

export const PromptSet = PromptGet.extend({
  text: z.string().max(MAX_PROMPT_CHARACTERS).nullable()
})

const MAX_SKILL_OVERRIDE_CHARACTERS = 100_000

export const SkillOverrideGet = z.object({ name: z.string().min(1) })

export const SkillOverrideSet = SkillOverrideGet.extend({
  text: z.string().max(MAX_SKILL_OVERRIDE_CHARACTERS).nullable()
})
