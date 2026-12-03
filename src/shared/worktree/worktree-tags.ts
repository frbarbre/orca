const TAG_COLLATOR = new Intl.Collator(undefined, { sensitivity: 'base' })

export function normalizeWorktreeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) {
    return []
  }
  const seen = new Set<string>()
  const result: string[] = []
  for (const tag of tags) {
    if (typeof tag !== 'string') {
      continue
    }
    const trimmed = tag.trim()
    const key = trimmed.toLowerCase()
    if (!trimmed || seen.has(key)) {
      continue
    }
    seen.add(key)
    result.push(trimmed)
  }
  return result
}

export function hasWorktreeTag(tags: readonly string[] | undefined, tag: string): boolean {
  const key = tag.toLowerCase()
  return (tags ?? []).some((candidate) => candidate.toLowerCase() === key)
}

export function worktreeMatchesTagFilter(
  worktree: { tags?: readonly string[] },
  tagFilter: readonly string[]
): boolean {
  return tagFilter.length === 0 || tagFilter.some((tag) => hasWorktreeTag(worktree.tags, tag))
}

export function worktreesTagState(
  worktrees: readonly { tags?: readonly string[] }[],
  tag: string
): boolean | 'indeterminate' {
  const carrying = worktrees.filter((worktree) => hasWorktreeTag(worktree.tags, tag)).length
  if (carrying === 0) {
    return false
  }
  return carrying === worktrees.length ? true : 'indeterminate'
}

export function planWorktreeTagToggle<W extends { tags?: readonly string[] }>(
  worktrees: readonly W[],
  tag: string
): { worktree: W; tags: string[] }[] {
  const key = tag.toLowerCase()
  if (worktreesTagState(worktrees, tag) === true) {
    return worktrees.map((worktree) => ({
      worktree,
      tags: (worktree.tags ?? []).filter((candidate) => candidate.toLowerCase() !== key)
    }))
  }
  return worktrees
    .filter((worktree) => !hasWorktreeTag(worktree.tags, tag))
    .map((worktree) => ({ worktree, tags: [...(worktree.tags ?? []), tag] }))
}

const TAG_COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#d946ef',
  '#ec4899'
] as const

export function worktreeTagColor(tag: string): string {
  let hash = 0
  for (const char of tag.toLowerCase()) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  }
  return TAG_COLORS[hash % TAG_COLORS.length] ?? TAG_COLORS[0]
}

export function collectKnownWorktreeTags(
  createdTags: readonly string[],
  worktrees: Iterable<{ tags?: readonly string[] }>
): string[] {
  const all = [...createdTags]
  for (const worktree of worktrees) {
    all.push(...(worktree.tags ?? []))
  }
  return normalizeWorktreeTags(all).sort(TAG_COLLATOR.compare)
}
