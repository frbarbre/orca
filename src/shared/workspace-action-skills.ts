import type { WorkspaceStatusRuleConfig } from './workspace-status-rule-config'
import { DEFAULT_AGENT_CLI_VALUE } from './default-agent-cli-value'
import {
  renderWorkspaceActionPrompt,
  resolveWorkspaceActionPromptTemplate,
  type WorkspaceActionPromptId
} from './workspace-action-prompts'

export const WORKSPACE_ACTION_SKILL_NAMES = [
  'orca-commit-and-push',
  'orca-create-pr',
  'orca-ready-for-review',
  'orca-review-pr',
  'orca-rereview-pr',
  'orca-quick-fix',
  'orca-quick-start'
] as const

export type WorkspaceActionSkillName = (typeof WORKSPACE_ACTION_SKILL_NAMES)[number]

export type WorkspaceActionSkill = { name: WorkspaceActionSkillName; content: string }

export type WorkspaceActionSkillEntry = WorkspaceActionSkill & {
  base: string
  overridden: boolean
}

type BaseSkill = WorkspaceActionSkill & { prompt: string }

export type WorkspaceActionSkillConfig = Pick<
  WorkspaceStatusRuleConfig,
  'actionPrompts' | 'reviewInbox' | 'skillOverrides'
>

export type WorkspaceActionSkillPrDefaults = {
  draft: boolean
  useTemplate: boolean
  prInstructions: string
}

const PR_LOOKUP = '`gh pr view --json number,url,title,baseRefName` for this branch'

const ACTION_VARIABLE_SOURCES: Record<string, string> = {
  branch: '`git branch --show-current`',
  worktreePath: '`git rev-parse --show-toplevel`',
  baseRef: `\`baseRefName\` from ${PR_LOOKUP}; with no pull request, the repository's default branch (\`gh repo view --json defaultBranchRef -q .defaultBranchRef.name\`)`,
  prNumber: `\`number\` from ${PR_LOOKUP}`,
  prUrl: `\`url\` from ${PR_LOOKUP}`,
  prTitle: `\`title\` from ${PR_LOOKUP}`
}

const REVIEW_LOOKUP = 'the `gh pr view` result'

const REVIEW_VARIABLE_SOURCES: Record<string, string> = {
  prNumber: `\`number\` from ${REVIEW_LOOKUP}`,
  title: `\`title\` from ${REVIEW_LOOKUP}`,
  author: `\`author.login\` from ${REVIEW_LOOKUP}`,
  branch: `\`headRefName\` from ${REVIEW_LOOKUP}`,
  baseRef: `\`baseRefName\` from ${REVIEW_LOOKUP}`,
  url: `\`url\` from ${REVIEW_LOOKUP}`,
  repo: '`gh repo view --json nameWithOwner -q .nameWithOwner`',
  sinceCommit:
    'the commit of your latest review on it: `gh api repos/<repo>/pulls/<number>/reviews --paginate --jq \'[.[] | select(.user.login == "<you>")] | last | .commit_id\'` with `<repo>` from `gh repo view --json nameWithOwner -q .nameWithOwner` and `<you>` from `gh api user -q .login`; with no earlier review, `baseRefName`',
  worktreePath: '`worktree.path` from step 3'
}

const LINEAR_CREATE_LOOKUP = 'the `orca linear create` result'

const QUICK_VARIABLE_SOURCES: Record<string, string> = {
  fix: 'the fix as the user described it, plus anything you already know about where the problem is',
  task: 'the task as the user described it, plus anything you already know about where the work goes',
  linearIssue: `\`issue.identifier\` from ${LINEAR_CREATE_LOOKUP}`,
  linearIssueUrl: `\`issue.url\` from ${LINEAR_CREATE_LOOKUP}`,
  baseRef:
    "the repository's default branch (`gh repo view --json defaultBranchRef -q .defaultBranchRef.name`)"
}

type QuickSkillSpec = {
  name: WorkspaceActionSkillName
  promptId: WorkspaceActionPromptId
  title: string
  tag: string
  work: string
  outcome: string
}

const QUICK_SKILLS: readonly QuickSkillSpec[] = [
  {
    name: 'orca-quick-fix',
    promptId: 'quickFix',
    title: 'Quick fix',
    tag: 'Quick Fix',
    work: 'fix',
    outcome: 'fixes it test-first, opens a ready pull request and turns on auto-merge'
  },
  {
    name: 'orca-quick-start',
    promptId: 'quickStart',
    title: 'Quick start',
    tag: 'Handmade',
    work: 'task',
    outcome: 'does it test-first and opens a ready pull request, leaving the merge to you'
  }
]

type ActionSkillSpec = {
  name: WorkspaceActionSkillName
  promptId: WorkspaceActionPromptId
  title: string
  summary: string
}

const ACTION_SKILLS: readonly ActionSkillSpec[] = [
  {
    name: 'orca-commit-and-push',
    promptId: 'commitAndPush',
    title: 'Commit & push',
    summary: 'commits and pushes the work in this worktree'
  },
  {
    name: 'orca-create-pr',
    promptId: 'createPullRequest',
    title: 'Create PR',
    summary: "commits and pushes this worktree's work and opens a pull request for its branch"
  },
  {
    name: 'orca-ready-for-review',
    promptId: 'readyForReview',
    title: 'Ready for review',
    summary: "gets this branch's draft pull request ready for review and marks it ready"
  }
]

export const SKILL_BY_ACTION_PROMPT: Partial<
  Record<WorkspaceActionPromptId, { name: WorkspaceActionSkillName; title: string }>
> = {
  ...Object.fromEntries(
    ACTION_SKILLS.map(({ promptId, name, title }) => [promptId, { name, title }])
  ),
  ...Object.fromEntries(
    QUICK_SKILLS.map(({ promptId, name, title }) => [promptId, { name, title }])
  )
}

function usedVariables(template: string): string[] {
  const names = new Set<string>()
  for (const match of template.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) {
    names.add(match[1])
  }
  return [...names]
}

function variableList(template: string, sources: Record<string, string>): string {
  const lines = usedVariables(template)
    .filter((name) => sources[name])
    .map((name) => `   - \`{{${name}}}\`: ${sources[name]}`)
  return lines.length > 0 ? lines.join('\n') : '   - Nothing to fill in.'
}

function frontmatter(name: string, description: string): string {
  return `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n`
}

const GENERATED_NOTE =
  'Orca writes this skill from its Automations settings and rewrites it whenever they change, so do not edit it here: change the prompt with `orca prompts set`, or replace the whole skill with `orca skills override set`.'

function renderWithPrDefaults(
  config: WorkspaceActionSkillConfig,
  promptId: WorkspaceActionPromptId,
  prDefaults: WorkspaceActionSkillPrDefaults
): string {
  return renderWorkspaceActionPrompt(
    resolveWorkspaceActionPromptTemplate(config.actionPrompts, promptId),
    {
      draftMode: prDefaults.draft ? 'as a draft' : 'ready for review (not a draft)',
      templateRule: prDefaults.useTemplate
        ? "Fill in the repository's pull request template if it has one."
        : 'Do not use a pull request template.',
      prInstructions: prDefaults.prInstructions
        ? `\nFollow these instructions for the pull request:\n${prDefaults.prInstructions}`
        : ''
    }
  )
}

function buildActionSkill(
  spec: ActionSkillSpec,
  config: WorkspaceActionSkillConfig,
  prDefaults: WorkspaceActionSkillPrDefaults
): BaseSkill {
  const template = renderWithPrDefaults(config, spec.promptId, prDefaults)
  const description = `Start a new Orca agent in the current worktree that ${spec.summary}, using the "${spec.title}" prompt from Orca's top bar. Use when the user asks for "${spec.title.toLowerCase()}" or runs /${spec.name}.`
  const content = `${frontmatter(spec.name, description)}
# ${spec.title}

${GENERATED_NOTE}

Do not do this work yourself. Hand it to a new agent in this worktree:

1. Fill in the prompt below, replacing each placeholder:
${variableList(template, ACTION_VARIABLE_SOURCES)}
2. Write the filled-in prompt to a temporary file and launch the agent with it:
   \`orca agent launch --agent ${DEFAULT_AGENT_CLI_VALUE} --worktree active --prompt "$(cat <file>)" --json\`
3. Reply with the agent handle (\`launch.outcome.handle\`) and stop. Do not wait for the agent to finish.

## Prompt

${template}
`
  return { name: spec.name, content, prompt: template }
}

function buildReviewSkill(
  name: WorkspaceActionSkillName,
  rereview: boolean,
  config: WorkspaceActionSkillConfig
): BaseSkill {
  const template = rereview
    ? config.reviewInbox.rereviewPromptTemplate
    : config.reviewInbox.promptTemplate
  const title = rereview ? 'Re-review a pull request' : 'Review a pull request'
  const description = rereview
    ? `Start an agent with Orca's re-review prompt in the Orca worktree of a pull request you reviewed before, reusing the one already linked to it or checking it out in a new one. Use when the user asks to re-review a pull request or runs /${name} <number or URL>.`
    : `Start an agent with Orca's review prompt in a pull request's Orca worktree, reusing the one already linked to it or checking it out in a new one. Use when the user asks to review a pull request or runs /${name} <number or URL>.`
  const content = `${frontmatter(name, description)}
# ${title}

${GENERATED_NOTE}

Do not review it yourself. Hand it to a new agent in the pull request's worktree. The user names the pull request by number or URL; ask if they did not.

1. Look it up: \`gh pr view <number or URL> --json number,title,author,url,headRefName,baseRefName\`. Run it, and the commands below, from a checkout of the pull request's repository.
2. Fetch its head into a local branch: \`git fetch origin +pull/<number>/head:orca-review-<number>\`.
3. Reuse a worktree that is already linked to the pull request. List them:
   \`orca worktree list --repo path:"$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")" --json | jq -r --argjson n <number> '.result.worktrees[] | select(.linkedPR == $n or any(.linkedItems[]?; .provider == "github" and .type == "pr" and .number == $n)) | "\\(.id)\\t\\(.path)"'\`
   Each line is \`worktree.id\`, a tab, then \`worktree.path\`. With several, take the one named \`review-<number>\`, else the first. Bring it up to the pull request's head with \`git -C <worktree.path> merge --ff-only orca-review-<number>\`; if that fails, leave the worktree as it is and say so in your reply.
   Only when no worktree matches, create one: \`orca worktree create --name review-<number> --base-branch orca-review-<number> --pr <number> --no-parent --json\`. Keep \`worktree.id\` and \`worktree.path\` from the result.
4. Fill in the prompt below, replacing each placeholder:
${variableList(template, REVIEW_VARIABLE_SOURCES)}
5. Write the filled-in prompt to a temporary file and launch the agent with it:
   \`orca agent launch --agent ${DEFAULT_AGENT_CLI_VALUE} --worktree id:<worktree.id> --prompt "$(cat <file>)" --json\`
6. Reply with the worktree path and the agent handle (\`launch.outcome.handle\`), and stop. Do not wait for the review.

## Prompt

${template.trim()}
`
  return { name, content, prompt: template.trim() }
}

function buildQuickSkill(
  { name, promptId, title, tag, work, outcome }: QuickSkillSpec,
  config: WorkspaceActionSkillConfig,
  prDefaults: WorkspaceActionSkillPrDefaults
): BaseSkill {
  const template = renderWithPrDefaults(config, promptId, prDefaults)
  const tagArg = /\s/.test(tag) ? `'${tag}'` : tag
  const description = `File a Linear issue for a small ${work} and hand it to a new Orca agent in its own ${tag}-tagged worktree, which ${outcome}. Use when the user asks for a ${title.toLowerCase()} or runs /${name} <what to do>.`
  const content = `${frontmatter(name, description)}
# ${title}

${GENERATED_NOTE}

Do not do the ${work} yourself. File it in Linear and hand it to a new agent in its own worktree. The user describes the ${work}; ask if they did not. Run the commands below from a checkout of the repository the ${work} belongs in.

1. File the issue: \`orca linear create --title <title> --team <team> --assignee me --body-file - --json\`, with a short title and a body saying what is wrong and what should happen instead. Take the team from the repository's instructions, or from \`orca linear team list --workspace all --json\` when there is only one; ask if it is unclear.
2. Fill in the prompt below, replacing each placeholder:
${variableList(template, QUICK_VARIABLE_SOURCES)}
3. Write the filled-in prompt to a temporary file and create the worktree with the agent in it, using the issue identifier in lowercase for \`--name\`:
   \`orca worktree create --name <identifier> --linear-issue <identifier> --tag ${tagArg} --no-parent --agent ${DEFAULT_AGENT_CLI_VALUE} --prompt "$(cat <file>)" --json\`
4. Reply with the Linear issue URL, the worktree path (\`worktree.path\`) and the agent handle (\`launch.outcome.handle\`), and stop. Do not wait for the ${work}.

## Prompt

${template}
`
  return { name, content, prompt: template }
}

function applyOverride(override: string, prompt: string, agent: string): string {
  return override.replace(/\{\{(prompt|agent)\}\}/g, (_match, key: string) =>
    key === 'prompt' ? prompt : agent
  )
}

export function listWorkspaceActionSkills(
  config: WorkspaceActionSkillConfig,
  prDefaults: WorkspaceActionSkillPrDefaults
): WorkspaceActionSkillEntry[] {
  const baseSkills = [
    ...ACTION_SKILLS.map((spec) => buildActionSkill(spec, config, prDefaults)),
    buildReviewSkill('orca-review-pr', false, config),
    buildReviewSkill('orca-rereview-pr', true, config),
    ...QUICK_SKILLS.map((spec) => buildQuickSkill(spec, config, prDefaults))
  ]
  return baseSkills.map(({ name, content, prompt }) => {
    const override = config.skillOverrides[name]
    return override
      ? {
          name,
          overridden: true,
          base: content,
          content: applyOverride(override, prompt, DEFAULT_AGENT_CLI_VALUE)
        }
      : { name, overridden: false, base: content, content }
  })
}

export function buildWorkspaceActionSkills(
  config: WorkspaceActionSkillConfig,
  prDefaults: WorkspaceActionSkillPrDefaults
): WorkspaceActionSkill[] {
  return listWorkspaceActionSkills(config, prDefaults).map(({ name, content }) => ({
    name,
    content
  }))
}
