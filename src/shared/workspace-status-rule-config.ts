import { isTuiAgent } from './tui-agent-config'
import { REVIEW_AGENT_NOTE_INSTRUCTION } from './agent-note-prompt'
import type { TuiAgent } from './tui-agent'
import type { WorkspaceStatus } from './worktree/types'
import {
  WORKSPACE_ACTION_PROMPT_IDS,
  type WorkspaceActionPromptId
} from './workspace-action-prompts'
import {
  WORKSPACE_ACTION_SKILL_NAMES,
  type WorkspaceActionSkillName
} from './workspace-action-skills'

/** Evaluation order. The first condition a pull request satisfies wins. */
export const WORKSPACE_STATUS_RULE_CONDITIONS = [
  'merged',
  'closed',
  'reviewing',
  'merge-queue',
  'conflicts',
  'draft',
  'self-review',
  'changes-requested',
  'merging',
  'pm-approval',
  'review'
] as const

export type WorkspaceStatusRuleCondition = (typeof WORKSPACE_STATUS_RULE_CONDITIONS)[number]

/** How the review agent's tab opens; 'default' follows the app's own default view. */
export type ReviewAgentView = 'chat' | 'terminal' | 'claude-web' | 'default'

export const REVIEW_AGENT_VIEWS: readonly ReviewAgentView[] = [
  'chat',
  'terminal',
  'claude-web',
  'default'
]

export type WorkspaceStatusRuleReviewInbox = {
  enabled: boolean
  agent: TuiAgent
  view: ReviewAgentView
  promptTemplate: string
  /** Used instead when the pull request comes back after a review you already sent. */
  rereviewPromptTemplate: string
}

export type WorkspaceStatusRuleConfig = {
  enabled: boolean
  /** Projects the rules act on. Empty means the rules do nothing. */
  repoIds: string[]
  statusByCondition: Partial<Record<WorkspaceStatusRuleCondition, WorkspaceStatus>>
  mergingCheckName: string
  /** Column a workspace Orca creates in a scoped project starts in, before any rule applies. */
  newWorkspaceStatus: WorkspaceStatus | null
  /** When `newWorkspaceStatus` was chosen; only workspaces created after it are moved. */
  newWorkspaceStatusSince: number | null
  /** Column whose workspaces the rules never move, remove or sync; null when none is chosen. */
  holdStatus: WorkspaceStatus | null
  /** `org/team-slug`, or null when PM approval is not in use. */
  pmApprovalTeam: string | null
  /** Fork: the label that marks your pull request as ready for its own review. */
  selfReviewLabel: string
  /** What to do once a pull request is merged or closed without merging. */
  onResolved: 'delete' | 'none'
  /** What to do once you have approved or requested changes on someone else's pull request. */
  onReviewed: 'delete' | 'none'
  /** Starts an agent to merge the base branch and push when your pull request lands in Conflicts. */
  resolveConflictsWithAgent: boolean
  /** The conflict agent's prompt; empty uses the built-in one. */
  conflictPromptTemplate: string
  /** Shell command run in the workspace when your pull request lands in Review; empty runs nothing. */
  reviewEnteredCommand: string
  /** The top bar's action buttons; an empty or missing entry uses the built-in prompt. */
  actionPrompts: Partial<Record<WorkspaceActionPromptId, string>>
  /** Fork: whole SKILL.md texts that replace Orca's base skills; set with `orca skills override`. */
  skillOverrides: Partial<Record<WorkspaceActionSkillName, string>>
  reviewInbox: WorkspaceStatusRuleReviewInbox
  /** `owner/repo#number` keys already acted on, so a create never repeats. */
  handledPullRequests: string[]
  /** Bumped when the meaning of `handledPullRequests` changes; an older ledger is discarded. */
  ledgerVersion?: number
}

export const DEFAULT_MERGING_CHECK_NAME = 'Reviews satisfied'

export const DEFAULT_SELF_REVIEW_LABEL = 'reviewed-by-flowbase-agent'

export const DEFAULT_REVIEW_PROMPT_TEMPLATE = `You are reviewing pull request #{{prNumber}} — "{{title}}" by {{author}} ({{url}}).
The branch {{branch}} is checked out and the diff is pointed at {{baseRef}}.

What UI changes should I check for?

Analyse the changes, and point out the most important bits of the PR and what could be
potential weak points. Analyse the architecture decisions; are they aligned with the codebase?

${REVIEW_AGENT_NOTE_INSTRUCTION}`

export const DEFAULT_REREVIEW_PROMPT_TEMPLATE = `You reviewed pull request #{{prNumber}} — "{{title}}" by {{author}} ({{url}}) before, and {{author}} has asked you to look again.
The branch {{branch}} is checked out and the diff is pointed at {{sinceCommit}}, the commit you last reviewed, so it shows only what has changed since.

Find the changes I asked for in my own review comments on this pull request, and for each one say how {{author}} answered it: done as asked, done differently, or not addressed. Quote the relevant part of the new code.

Then flag anything new that arrived with these commits and was not part of what I asked for.`

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? { ...value } : null
}

/** 1 drops ledgers written by the removed seeding step, which recorded reviews
 *  as handled without ever cloning them. Re-cloning something that does have a
 *  workspace is already prevented by the linked-PR and branch checks. */
const SEED_LEDGER_VERSION = 1

const MAX_HANDLED_PULL_REQUESTS = 500
const MAX_CHECK_NAME_LENGTH = 120
const MAX_TEAM_LENGTH = 120
const MAX_COMMAND_LENGTH = 1000

export function cloneDefaultWorkspaceStatusRuleConfig(): WorkspaceStatusRuleConfig {
  return {
    enabled: false,
    repoIds: [],
    statusByCondition: {},
    mergingCheckName: DEFAULT_MERGING_CHECK_NAME,
    newWorkspaceStatus: null,
    newWorkspaceStatusSince: null,
    holdStatus: null,
    pmApprovalTeam: null,
    selfReviewLabel: DEFAULT_SELF_REVIEW_LABEL,
    onResolved: 'none',
    onReviewed: 'none',
    resolveConflictsWithAgent: false,
    conflictPromptTemplate: '',
    reviewEnteredCommand: '',
    actionPrompts: {},
    skillOverrides: {},
    reviewInbox: {
      enabled: false,
      agent: 'claude',
      view: 'chat',
      promptTemplate: DEFAULT_REVIEW_PROMPT_TEMPLATE,
      rereviewPromptTemplate: DEFAULT_REREVIEW_PROMPT_TEMPLATE
    },
    handledPullRequests: [],
    ledgerVersion: SEED_LEDGER_VERSION
  }
}

export function makeHandledPullRequestKey(
  repo: { owner: string; repo: string },
  number: number,
  reviewedCommit?: string | null
): string {
  const key = `${repo.owner}/${repo.repo}#${number}`
  return reviewedCommit ? `${key}@${reviewedCommit}` : key
}

/** Whether a ledger entry belongs to this pull request, whichever review it was keyed on. */
export function isHandledKeyForPullRequest(entry: string, pullRequestKey: string): boolean {
  return entry === pullRequestKey || entry.startsWith(`${pullRequestKey}@`)
}

function sanitizeString(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== 'string') {
    return fallback
  }
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLength) : fallback
}

function sanitizeStatusByCondition(
  value: unknown
): Partial<Record<WorkspaceStatusRuleCondition, WorkspaceStatus>> {
  const raw = asRecord(value)
  if (!raw) {
    return {}
  }
  const mapped: Partial<Record<WorkspaceStatusRuleCondition, WorkspaceStatus>> = {}
  for (const condition of WORKSPACE_STATUS_RULE_CONDITIONS) {
    const status = raw[condition]
    if (typeof status === 'string' && status.trim()) {
      mapped[condition] = status.trim()
    }
  }
  return mapped
}

function sanitizeNewWorkspaceStatus(
  status: unknown,
  since: unknown
): Pick<WorkspaceStatusRuleConfig, 'newWorkspaceStatus' | 'newWorkspaceStatusSince'> {
  if (typeof status !== 'string' || !status.trim()) {
    return { newWorkspaceStatus: null, newWorkspaceStatusSince: null }
  }
  return {
    newWorkspaceStatus: status.trim(),
    newWorkspaceStatusSince: typeof since === 'number' && Number.isFinite(since) ? since : null
  }
}

function sanitizeReviewInbox(value: unknown): WorkspaceStatusRuleReviewInbox {
  const defaults = cloneDefaultWorkspaceStatusRuleConfig().reviewInbox
  const raw = asRecord(value)
  if (!raw) {
    return defaults
  }
  return {
    enabled: raw.enabled === true,
    agent: isTuiAgent(raw.agent) ? raw.agent : defaults.agent,
    view: REVIEW_AGENT_VIEWS.find((view) => view === raw.view) ?? defaults.view,
    promptTemplate:
      typeof raw.promptTemplate === 'string' && raw.promptTemplate.trim()
        ? raw.promptTemplate
        : defaults.promptTemplate,
    rereviewPromptTemplate:
      typeof raw.rereviewPromptTemplate === 'string' && raw.rereviewPromptTemplate.trim()
        ? raw.rereviewPromptTemplate
        : defaults.rereviewPromptTemplate
  }
}

const MAX_ACTION_PROMPT_LENGTH = 8000

function sanitizeActionPrompts(value: unknown): Partial<Record<WorkspaceActionPromptId, string>> {
  const raw = asRecord(value)
  const prompts: Partial<Record<WorkspaceActionPromptId, string>> = {}
  for (const id of WORKSPACE_ACTION_PROMPT_IDS) {
    const prompt = raw?.[id]
    if (typeof prompt === 'string' && prompt.trim()) {
      prompts[id] = prompt.slice(0, MAX_ACTION_PROMPT_LENGTH)
    }
  }
  return prompts
}

const MAX_SKILL_OVERRIDE_LENGTH = 100_000

function sanitizeSkillOverrides(value: unknown): Partial<Record<WorkspaceActionSkillName, string>> {
  const raw = asRecord(value)
  const overrides: Partial<Record<WorkspaceActionSkillName, string>> = {}
  for (const name of WORKSPACE_ACTION_SKILL_NAMES) {
    const text = raw?.[name]
    if (typeof text === 'string' && text.trim()) {
      overrides[name] = text.slice(0, MAX_SKILL_OVERRIDE_LENGTH)
    }
  }
  return overrides
}

function sanitizeHandledPullRequests(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }
  const keys = value.filter((entry): entry is string => typeof entry === 'string' && !!entry.trim())
  // Why: newest keys matter most, so an overlong ledger drops its oldest entries.
  return [...new Set(keys)].slice(-MAX_HANDLED_PULL_REQUESTS)
}

export function normalizeWorkspaceStatusRuleConfig(value: unknown): WorkspaceStatusRuleConfig {
  const defaults = cloneDefaultWorkspaceStatusRuleConfig()
  const raw = asRecord(value)
  if (!raw) {
    return defaults
  }
  const pmApprovalTeam =
    typeof raw.pmApprovalTeam === 'string' && raw.pmApprovalTeam.trim()
      ? raw.pmApprovalTeam.trim().slice(0, MAX_TEAM_LENGTH)
      : null
  return {
    enabled: raw.enabled === true,
    repoIds: Array.isArray(raw.repoIds)
      ? [
          ...new Set(
            raw.repoIds.filter((id): id is string => typeof id === 'string' && !!id.trim())
          )
        ]
      : [],
    statusByCondition: sanitizeStatusByCondition(raw.statusByCondition),
    mergingCheckName: sanitizeString(
      raw.mergingCheckName,
      defaults.mergingCheckName,
      MAX_CHECK_NAME_LENGTH
    ),
    ...sanitizeNewWorkspaceStatus(raw.newWorkspaceStatus, raw.newWorkspaceStatusSince),
    holdStatus:
      typeof raw.holdStatus === 'string' && raw.holdStatus.trim() ? raw.holdStatus.trim() : null,
    pmApprovalTeam,
    selfReviewLabel: sanitizeString(
      raw.selfReviewLabel,
      defaults.selfReviewLabel,
      MAX_CHECK_NAME_LENGTH
    ),
    onResolved: raw.onResolved === 'delete' ? 'delete' : 'none',
    onReviewed: raw.onReviewed === 'delete' ? 'delete' : 'none',
    resolveConflictsWithAgent: raw.resolveConflictsWithAgent === true,
    conflictPromptTemplate:
      typeof raw.conflictPromptTemplate === 'string'
        ? raw.conflictPromptTemplate.slice(0, MAX_ACTION_PROMPT_LENGTH)
        : '',
    reviewEnteredCommand:
      typeof raw.reviewEnteredCommand === 'string'
        ? raw.reviewEnteredCommand.trim().slice(0, MAX_COMMAND_LENGTH)
        : '',
    actionPrompts: sanitizeActionPrompts(raw.actionPrompts),
    skillOverrides: sanitizeSkillOverrides(raw.skillOverrides),
    reviewInbox: sanitizeReviewInbox(raw.reviewInbox),
    handledPullRequests:
      raw.ledgerVersion === SEED_LEDGER_VERSION
        ? sanitizeHandledPullRequests(raw.handledPullRequests)
        : [],
    ledgerVersion: SEED_LEDGER_VERSION
  }
}

export function parsePmApprovalTeam(value: string | null): { org: string; slug: string } | null {
  if (!value) {
    return null
  }
  const [org, slug] = value.split('/')
  return org?.trim() && slug?.trim() ? { org: org.trim(), slug: slug.trim() } : null
}
