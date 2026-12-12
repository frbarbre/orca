import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { getIndexedAllWorktrees } from '@/store/worktree-repo-index'
import { selectWorktreesByRepo } from '@/store/workspace-record-selectors'
import { getWorkspaceAttachmentSourceContext } from '@/components/sidebar/workspace-attachment-source-result'
import { getWorkspaceReferenceLinearWorkspaceId } from '@/components/sidebar/workspace-reference-details'
import type { Repo } from '../../../shared/repo-types'
import type { Worktree } from '../../../shared/worktree/types'
import {
  worktreeLinearProjectFromIssue,
  worktreeLinearProjectNeedsWrite
} from '../../../shared/worktree/worktree-linear-project'

export type WorktreeLinearProjectSyncDeps = Pick<
  AppState,
  'fetchLinearIssue' | 'updateWorktreeMeta'
> & {
  worktrees: readonly Worktree[]
  repos: readonly Repo[]
}

const RESYNC_AFTER_MS = 10 * 60_000
const SETTLE_MS = 1_000

/** Reads every linked issue, visible or not, so filtered-out worktrees still carry their project. */
export async function syncWorktreeLinearProjects(
  deps: WorktreeLinearProjectSyncDeps,
  attempted: Set<string>
): Promise<void> {
  for (const worktree of deps.worktrees) {
    const identifier = worktree.linkedLinearIssue
    if (!identifier || worktree.isArchived) {
      continue
    }
    const key = `${worktree.id}::${identifier}`
    if (attempted.has(key)) {
      continue
    }
    attempted.add(key)
    const repo = deps.repos.find((candidate) => candidate.id === worktree.repoId)
    const sourceContext = getWorkspaceAttachmentSourceContext('linear', repo, worktree)
    const workspaceId = getWorkspaceReferenceLinearWorkspaceId(
      worktree.linkedLinearIssueWorkspaceId,
      sourceContext
    )
    let issue: Awaited<ReturnType<AppState['fetchLinearIssue']>>
    try {
      issue = await deps.fetchLinearIssue(identifier, workspaceId, { sourceContext })
    } catch {
      attempted.delete(key)
      continue
    }
    if (!issue) {
      continue
    }
    const next = worktreeLinearProjectFromIssue(identifier, issue)
    if (worktreeLinearProjectNeedsWrite(worktree.linearProject, next)) {
      await deps.updateWorktreeMeta(worktree.id, { linearProject: next })
    }
  }
}

/** Fork: keeps each worktree's saved Linear project current for the Linear project filter. */
export function installWorktreeLinearProjectSync(): () => void {
  const attempted = new Set<string>()
  let lastFullSync = Date.now()
  let timer: ReturnType<typeof setTimeout> | null = null
  let running = false

  const run = (): void => {
    timer = null
    if (running) {
      schedule()
      return
    }
    running = true
    const state = useAppStore.getState()
    void syncWorktreeLinearProjects(
      {
        worktrees: getIndexedAllWorktrees(selectWorktreesByRepo(state)),
        repos: state.repos,
        fetchLinearIssue: state.fetchLinearIssue,
        updateWorktreeMeta: state.updateWorktreeMeta
      },
      attempted
    ).finally(() => {
      running = false
    })
  }
  const schedule = (): void => {
    if (timer === null) {
      timer = setTimeout(run, SETTLE_MS)
    }
  }
  const onFocus = (): void => {
    if (Date.now() - lastFullSync > RESYNC_AFTER_MS) {
      lastFullSync = Date.now()
      attempted.clear()
      schedule()
    }
  }

  const unsubscribe = useAppStore.subscribe((state, previous) => {
    if (selectWorktreesByRepo(state) !== selectWorktreesByRepo(previous)) {
      schedule()
    }
  })
  window.addEventListener('focus', onFocus)
  schedule()
  return () => {
    unsubscribe()
    window.removeEventListener('focus', onFocus)
    if (timer !== null) {
      clearTimeout(timer)
    }
  }
}
