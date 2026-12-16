import type { CommandSpec } from '../args'
import { GLOBAL_FLAGS } from '../args'

const NAME_NOTE =
  'A skill is named as Orca writes it: orca-commit-and-push, orca-create-pr, orca-ready-for-review, orca-review-pr, orca-rereview-pr, orca-quick-fix or orca-quick-start (a leading / is fine).'

export const SKILL_OVERRIDE_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['skills', 'override', 'list'],
    summary: 'List the skills Orca writes and whether each is overridden or the base one',
    usage: 'orca skills override list [--json]',
    allowedFlags: [...GLOBAL_FLAGS],
    notes: ['--json includes each skill’s override, base text and the text Orca writes.'],
    examples: ['orca skills override list']
  },
  {
    path: ['skills', 'override', 'show'],
    summary: 'Print a skill’s override, or its base text when it has none',
    usage: 'orca skills override show <name> [--base] [--json]',
    positionalArgs: ['name'],
    allowedFlags: [...GLOBAL_FLAGS, 'name', 'base'],
    notes: [NAME_NOTE, '--base prints the base skill Orca ships even when it is overridden.'],
    examples: [
      'orca skills override show orca-quick-fix > quick-fix.md',
      'orca skills override show orca-quick-fix --base'
    ]
  },
  {
    path: ['skills', 'override', 'set'],
    summary: 'Replace a whole skill Orca writes with your own SKILL.md, without a release',
    usage: 'orca skills override set <name> (--body <text> | --body-file <path|->) [--json]',
    positionalArgs: ['name'],
    allowedFlags: [...GLOBAL_FLAGS, 'name', 'body', 'body-file'],
    notes: [
      NAME_NOTE,
      'The skill is rewritten right away. {{prompt}} becomes the skill’s prompt from Automations, so orca prompts set still reaches it, and {{agent}} becomes `default`, so the launch follows your default agent setting.',
      'Start from orca skills override show <name> --base; keep the frontmatter so agents still find the skill.'
    ],
    examples: [
      'orca skills override set orca-quick-fix --body-file quick-fix.md',
      'orca skills override set orca-review-pr --body-file - < review.md'
    ]
  },
  {
    path: ['skills', 'override', 'reset'],
    summary: 'Drop a skill’s override so Orca writes the base one again',
    usage: 'orca skills override reset <name> [--json]',
    positionalArgs: ['name'],
    allowedFlags: [...GLOBAL_FLAGS, 'name'],
    notes: [NAME_NOTE],
    examples: ['orca skills override reset orca-quick-fix']
  }
]
