import type { PromptEntry } from '../../shared/prompt-definitions'
import { readCommandBody } from '../command-body-input'
import type { CommandHandler, HandlerContext } from '../dispatch'
import { getOptionalStringFlag, getRequiredStringFlag } from '../flags'
import { printResult } from '../format'

const MAX_PROMPT_CHARACTERS = 100_000

function lookup(ctx: HandlerContext): { key: string; project?: string } {
  const project = getOptionalStringFlag(ctx.flags, 'project')
  return { key: getRequiredStringFlag(ctx.flags, 'key'), ...(project ? { project } : {}) }
}

function describe(prompt: PromptEntry): string {
  const where = prompt.project ? ` [${prompt.project.name}]` : ''
  const skill = prompt.skill ? ` /${prompt.skill}` : ''
  const state = prompt.customized ? 'customized' : 'default'
  return `${prompt.key}${where}  ${prompt.label}${skill}  (${state})`
}

async function setPrompt(ctx: HandlerContext, text: string | null): Promise<void> {
  const response = await ctx.client.call<{ prompt: PromptEntry }>('prompts.set', {
    ...lookup(ctx),
    text
  })
  printResult(response, ctx.json, ({ prompt }) =>
    text === null ? `Reset ${describe(prompt)}.` : `Saved ${describe(prompt)}.`
  )
}

export const PROMPTS_HANDLERS: Record<string, CommandHandler> = {
  'prompts list': async (ctx) => {
    const project = getOptionalStringFlag(ctx.flags, 'project')
    const response = await ctx.client.call<{ prompts: PromptEntry[] }>(
      'prompts.list',
      project ? { project } : {}
    )
    printResult(response, ctx.json, ({ prompts }) => prompts.map(describe).join('\n'))
  },
  'prompts show': async (ctx) => {
    const response = await ctx.client.call<{ prompt: PromptEntry }>('prompts.get', lookup(ctx))
    printResult(response, ctx.json, ({ prompt }) => prompt.text)
  },
  'prompts set': async (ctx) => {
    const text = await readCommandBody(ctx.flags, ctx.cwd, {
      required: true,
      maximumCharacters: MAX_PROMPT_CHARACTERS,
      tooLargeCode: 'prompt_too_large',
      label: 'The prompt'
    })
    await setPrompt(ctx, text)
  },
  'prompts reset': (ctx) => setPrompt(ctx, null)
}
