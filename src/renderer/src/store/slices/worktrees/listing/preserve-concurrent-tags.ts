import type { Worktree } from '../../../../../../shared/worktree/types'

function sameTags(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  const left = a ?? []
  const right = b ?? []
  return left.length === right.length && left.every((tag, index) => tag === right[index])
}

/** Fork: a refresh that predates a tag edit must not put the old tags back. */
export function preserveConcurrentTags<T extends Worktree>(
  incoming: readonly T[],
  requestStarted: readonly Worktree[] | undefined,
  current: readonly Worktree[] | undefined,
  matchesRefreshHost: (worktree: Worktree) => boolean
): T[] {
  if (!requestStarted || !current) {
    return [...incoming]
  }
  const startedById = new Map(
    requestStarted.filter(matchesRefreshHost).map((worktree) => [worktree.id, worktree])
  )
  const currentById = new Map(
    current.filter(matchesRefreshHost).map((worktree) => [worktree.id, worktree])
  )
  return incoming.map((worktree) => {
    const started = startedById.get(worktree.id)
    const latest = currentById.get(worktree.id)
    if (
      !started ||
      !latest ||
      sameTags(started.tags, latest.tags) ||
      !sameTags(worktree.tags, started.tags)
    ) {
      return worktree
    }
    return { ...worktree, tags: latest.tags ?? [] }
  })
}
