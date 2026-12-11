import type { CommandSpec } from '../args'
import { GLOBAL_FLAGS } from '../args'

const KEY_NOTE =
  'A prompt is named by its key from orca prompts list, or by the skill it writes (orca-create-pr, /orca-review-pr, …).'
const PROJECT_NOTE =
  'With --project <name or id>, a source-control.* key reads or writes that project’s override instead of the global prompt; ci-triage always needs it.'

export const PROMPTS_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['prompts', 'list'],
    summary:
      "List Orca's editable prompts: top bar actions, skills, review inbox, rules, source control, CI triage and quick commands",
    usage: 'orca prompts list [--project <name-or-id>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'project'],
    notes: [
      'Without --project, project prompts are listed only where a project overrides the global one, plus CI triage where it is on.',
      '--json includes each prompt’s full text.'
    ],
    examples: ['orca prompts list', 'orca prompts list --project flowbase --json']
  },
  {
    path: ['prompts', 'show'],
    summary: 'Print the text of one prompt',
    usage: 'orca prompts show <key> [--project <name-or-id>] [--json]',
    positionalArgs: ['key'],
    allowedFlags: [...GLOBAL_FLAGS, 'key', 'project'],
    notes: [KEY_NOTE, PROJECT_NOTE],
    examples: [
      'orca prompts show orca-create-pr > create-pr.md',
      'orca prompts show source-control.resolve-comments --project flowbase'
    ]
  },
  {
    path: ['prompts', 'set'],
    summary: 'Replace the text of one prompt in the running Orca',
    usage:
      'orca prompts set <key> (--body <text> | --body-file <path|->) [--project <name-or-id>] [--json]',
    positionalArgs: ['key'],
    allowedFlags: [...GLOBAL_FLAGS, 'key', 'project', 'body', 'body-file'],
    notes: [
      KEY_NOTE,
      PROJECT_NOTE,
      'Skills built from a prompt (orca-commit-and-push, orca-create-pr, orca-review-pr, …) are rewritten right away.',
      'Keep the {{variable}} or {basePrompt} placeholders the prompt uses; orca prompts show prints the current text to start from.'
    ],
    examples: [
      'orca prompts set orca-create-pr --body-file create-pr.md',
      'orca prompts set ci-triage --project flowbase --body-file - < triage.md'
    ]
  },
  {
    path: ['prompts', 'reset'],
    summary: 'Put one prompt back to its default',
    usage: 'orca prompts reset <key> [--project <name-or-id>] [--json]',
    positionalArgs: ['key'],
    allowedFlags: [...GLOBAL_FLAGS, 'key', 'project'],
    notes: [
      KEY_NOTE,
      'With --project, the project’s override is removed and it follows the global prompt again.'
    ],
    examples: [
      'orca prompts reset review',
      'orca prompts reset source-control.fix-checks --project flowbase'
    ]
  }
]
