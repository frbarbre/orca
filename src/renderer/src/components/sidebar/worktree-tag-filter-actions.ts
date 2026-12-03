import { hasWorktreeTag, worktreeMatchesTagFilter } from '../../../../shared/worktree/worktree-tags'

export function toggleTag(tags: readonly string[], tag: string): string[] {
  const key = tag.toLowerCase()
  return hasWorktreeTag(tags, tag)
    ? tags.filter((candidate) => candidate.toLowerCase() !== key)
    : [...tags, tag]
}

export function revealWorktreeTagFilter(
  state: {
    worktreeTagFilter: readonly string[]
    setWorktreeTagFilter: (tags: readonly string[]) => void
  },
  worktree: { tags?: readonly string[] }
): void {
  if (!worktreeMatchesTagFilter(worktree, state.worktreeTagFilter)) {
    state.setWorktreeTagFilter([])
  }
}
