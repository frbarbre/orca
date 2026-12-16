import type { GitHubPRStackEntry, PRInfo } from './pull-request-types'

export type GitHubPRStackAutoMergeStep = 'merge' | 'wait' | 'done'

const READY_MERGE_STATES: ReadonlySet<string> = new Set(['CLEAN', 'HAS_HOOKS', 'UNSTABLE'])

export function isGitHubPRStackEntryReady(entry: GitHubPRStackEntry): boolean {
  return (
    entry.state === 'open' &&
    entry.inMergeQueue !== true &&
    entry.mergeStateStatus != null &&
    READY_MERGE_STATES.has(entry.mergeStateStatus)
  )
}

// Merging a mid-stack PR lands every PR below it, so only those need to be ready.
export function resolveGitHubPRStackAutoMergeStep(
  pr: Pick<PRInfo, 'number' | 'state' | 'stack'>
): GitHubPRStackAutoMergeStep {
  if (pr.state === 'merged' || pr.state === 'closed' || !pr.stack) {
    return 'done'
  }
  const entries = pr.stack.entries
  const armed = entries?.find((entry) => entry.number === pr.number)
  if (!entries || entries.length !== pr.stack.size || !armed) {
    return 'wait'
  }
  const toMerge = entries.filter(
    (entry) => entry.position <= armed.position && entry.state !== 'merged'
  )
  if (toMerge.some((entry) => entry.state === 'closed' || entry.inMergeQueue === true)) {
    return 'done'
  }
  return toMerge.every(isGitHubPRStackEntryReady) ? 'merge' : 'wait'
}
