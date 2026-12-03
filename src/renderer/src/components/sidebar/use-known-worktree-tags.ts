import { useMemo } from 'react'
import { useAppStore } from '@/store'
import { getIndexedAllWorktrees } from '@/store/worktree-repo-index'
import { selectWorktreesByRepo } from '@/store/workspace-record-selectors'
import { collectKnownWorktreeTags } from '../../../../shared/worktree/worktree-tags'

export function useKnownWorktreeTags(): string[] {
  const worktreeTags = useAppStore((s) => s.worktreeTags)
  const worktreeTagFilter = useAppStore((s) => s.worktreeTagFilter)
  const worktreesByRepo = useAppStore((s) => selectWorktreesByRepo(s))
  return useMemo(
    () =>
      collectKnownWorktreeTags(
        [...worktreeTags, ...worktreeTagFilter],
        getIndexedAllWorktrees(worktreesByRepo)
      ),
    [worktreeTags, worktreeTagFilter, worktreesByRepo]
  )
}
