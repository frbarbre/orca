import type { Worktree } from '../../../../shared/worktree/types'
import { worktreeMatchesLinearProjectFilter } from '../../../../shared/worktree/worktree-linear-project'

export function toggleLinearProject(projectIds: readonly string[], projectId: string): string[] {
  return projectIds.includes(projectId)
    ? projectIds.filter((candidate) => candidate !== projectId)
    : [...projectIds, projectId]
}

export function revealWorktreeLinearProjectFilter(
  state: {
    worktreeLinearProjectFilter: readonly string[]
    setWorktreeLinearProjectFilter: (projectIds: readonly string[]) => void
    alwaysShowPrimaryWorktree: boolean
  },
  worktree: Pick<Worktree, 'linkedLinearIssue' | 'linearProject' | 'isMainWorktree'>
): void {
  if (state.alwaysShowPrimaryWorktree && worktree.isMainWorktree) {
    return
  }
  if (!worktreeMatchesLinearProjectFilter(worktree, state.worktreeLinearProjectFilter)) {
    state.setWorktreeLinearProjectFilter([])
  }
}
