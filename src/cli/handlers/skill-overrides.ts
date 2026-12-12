import type { SkillOverrideEntry } from '../../shared/settings-transfer-cli'
import { readCommandBody } from '../command-body-input'
import type { CommandHandler, HandlerContext } from '../dispatch'
import { getRequiredStringFlag } from '../flags'
import { printResult } from '../format'

const MAX_SKILL_OVERRIDE_CHARACTERS = 100_000

function describe(skill: SkillOverrideEntry): string {
  return `${skill.name}  (${skill.overridden ? 'overridden' : 'base'})`
}

async function setOverride(ctx: HandlerContext, text: string | null): Promise<void> {
  const response = await ctx.client.call<{ skill: SkillOverrideEntry }>('skillOverrides.set', {
    name: getRequiredStringFlag(ctx.flags, 'name'),
    text
  })
  printResult(response, ctx.json, ({ skill }) =>
    text === null ? `Reset ${describe(skill)}.` : `Saved ${describe(skill)}.`
  )
}

export const SKILL_OVERRIDE_HANDLERS: Record<string, CommandHandler> = {
  'skills override list': async (ctx) => {
    const response = await ctx.client.call<{ skills: SkillOverrideEntry[] }>(
      'skillOverrides.list',
      {}
    )
    printResult(response, ctx.json, ({ skills }) => skills.map(describe).join('\n'))
  },
  'skills override show': async (ctx) => {
    const response = await ctx.client.call<{ skill: SkillOverrideEntry }>('skillOverrides.get', {
      name: getRequiredStringFlag(ctx.flags, 'name')
    })
    const base = ctx.flags.has('base')
    printResult(response, ctx.json, ({ skill }) =>
      base ? skill.base : (skill.override ?? skill.base)
    )
  },
  'skills override set': async (ctx) => {
    const text = await readCommandBody(ctx.flags, ctx.cwd, {
      required: true,
      maximumCharacters: MAX_SKILL_OVERRIDE_CHARACTERS,
      tooLargeCode: 'skill_override_too_large',
      label: 'The skill'
    })
    await setOverride(ctx, text)
  },
  'skills override reset': (ctx) => setOverride(ctx, null)
}
