import { useAppStore } from '@/store'
import { getIndexedAllWorktrees } from '@/store/worktree-repo-index'
import { selectWorktreesByRepo } from '@/store/workspace-record-selectors'
import type { Worktree } from '../../../../shared/worktree/types'
import {
  normalizeWorktreeTags,
  planWorktreeTagRemoval,
  planWorktreeTagRename,
  renameWorktreeTagColor,
  renameWorktreeTagIn,
  withWorktreeTagColor
} from '../../../../shared/worktree/worktree-tags'

function writeWorktreeTags(plan: readonly { worktree: Worktree; tags: string[] }[]): void {
  const { updateWorktreeMeta } = useAppStore.getState()
  for (const { worktree, tags } of plan) {
    void updateWorktreeMeta(worktree.id, { tags }, { executionHostId: worktree.hostId ?? 'local' })
  }
}

function allWorktrees(): Worktree[] {
  return getIndexedAllWorktrees(selectWorktreesByRepo(useAppStore.getState()))
}

export function renameWorktreeTag(from: string, rawTo: string): void {
  const [to] = normalizeWorktreeTags([rawTo])
  if (!to || to === from) {
    return
  }
  writeWorktreeTags(planWorktreeTagRename(allWorktrees(), from, to))
  const state = useAppStore.getState()
  state.setWorktreeTags(renameWorktreeTagIn(state.worktreeTags, from, to))
  state.setWorktreeTagFilter(renameWorktreeTagIn(state.worktreeTagFilter, from, to))
  state.setWorktreeTagColors(renameWorktreeTagColor(state.worktreeTagColors, from, to))
}

export function deleteWorktreeTag(tag: string): void {
  writeWorktreeTags(planWorktreeTagRemoval(allWorktrees(), tag))
  const state = useAppStore.getState()
  const key = tag.toLowerCase()
  const without = (tags: readonly string[]) =>
    tags.filter((candidate) => candidate.toLowerCase() !== key)
  state.setWorktreeTags(without(state.worktreeTags))
  state.setWorktreeTagFilter(without(state.worktreeTagFilter))
  state.setWorktreeTagColors(withWorktreeTagColor(state.worktreeTagColors, tag, null))
}

export function setWorktreeTagColor(tag: string, color: string | null): void {
  const state = useAppStore.getState()
  state.setWorktreeTagColors(withWorktreeTagColor(state.worktreeTagColors, tag, color))
}
