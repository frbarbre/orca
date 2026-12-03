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

export const WORKTREE_TAG_PALETTE = [
  { id: 'red', color: '#ef4444' },
  { id: 'orange', color: '#f97316' },
  { id: 'yellow', color: '#eab308' },
  { id: 'green', color: '#22c55e' },
  { id: 'teal', color: '#14b8a6' },
  { id: 'cyan', color: '#06b6d4' },
  { id: 'blue', color: '#3b82f6' },
  { id: 'violet', color: '#8b5cf6' },
  { id: 'fuchsia', color: '#d946ef' },
  { id: 'pink', color: '#ec4899' }
] as const

export type WorktreeTagColors = Readonly<Record<string, string>>

export function worktreeTagColor(tag: string): string {
  let hash = 0
  for (const char of tag.toLowerCase()) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  }
  return (WORKTREE_TAG_PALETTE[hash % WORKTREE_TAG_PALETTE.length] ?? WORKTREE_TAG_PALETTE[0]).color
}

export function resolveWorktreeTagColor(tag: string, colors: WorktreeTagColors): string {
  return colors[tag.toLowerCase()] ?? worktreeTagColor(tag)
}

export function normalizeWorktreeTagColors(colors: unknown): Record<string, string> {
  if (!colors || typeof colors !== 'object' || Array.isArray(colors)) {
    return {}
  }
  const result: Record<string, string> = {}
  for (const [tag, color] of Object.entries(colors)) {
    const key = tag.trim().toLowerCase()
    if (key && typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
      result[key] = color.toLowerCase()
    }
  }
  return result
}

export function withWorktreeTagColor(
  colors: WorktreeTagColors,
  tag: string,
  color: string | null
): Record<string, string> {
  const key = tag.toLowerCase()
  const rest = Object.fromEntries(Object.entries(colors).filter(([candidate]) => candidate !== key))
  return color === null ? rest : { ...rest, [key]: color }
}

export function renameWorktreeTagColor(
  colors: WorktreeTagColors,
  from: string,
  to: string
): Record<string, string> {
  const color = colors[from.toLowerCase()]
  if (color === undefined) {
    return { ...colors }
  }
  return withWorktreeTagColor(withWorktreeTagColor(colors, from, null), to, color)
}

export function renameWorktreeTagIn(tags: readonly string[], from: string, to: string): string[] {
  const key = from.toLowerCase()
  return normalizeWorktreeTags(tags.map((tag) => (tag.toLowerCase() === key ? to : tag)))
}

export function planWorktreeTagRename<W extends { tags?: readonly string[] }>(
  worktrees: readonly W[],
  from: string,
  to: string
): { worktree: W; tags: string[] }[] {
  const toKey = to.toLowerCase()
  return worktrees
    .filter((worktree) => hasWorktreeTag(worktree.tags, from))
    .map((worktree) => {
      const withoutTarget = (worktree.tags ?? []).filter(
        (tag) => tag.toLowerCase() !== toKey || toKey === from.toLowerCase()
      )
      return { worktree, tags: renameWorktreeTagIn(withoutTarget, from, to) }
    })
}

export function planWorktreeTagRemoval<W extends { tags?: readonly string[] }>(
  worktrees: readonly W[],
  tag: string
): { worktree: W; tags: string[] }[] {
  const key = tag.toLowerCase()
  return worktrees
    .filter((worktree) => hasWorktreeTag(worktree.tags, tag))
    .map((worktree) => ({
      worktree,
      tags: (worktree.tags ?? []).filter((candidate) => candidate.toLowerCase() !== key)
    }))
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
