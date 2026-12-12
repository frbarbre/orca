import type { Worktree } from '../../../../shared/worktree/types'
import {
  filterWorkspaceRows,
  NO_WORKSPACE_ROW_FILTERS,
  type WorkspaceRowFactReader,
  type WorkspaceRowFilters
} from '../../../../shared/workspace-view/workspace-row-filters'
import { worktreeMatchesTagFilter } from '../../../../shared/worktree/worktree-tags'
import { worktreeMatchesLinearProjectFilter } from '../../../../shared/worktree/worktree-linear-project'

export type ForkWorktreeFilterOptions = {
  worktreeTagFilter?: readonly string[]
  worktreeLinearProjectFilter?: readonly string[]
  alwaysShowPrimaryWorktree?: boolean
  forcedVisibleWorktreeIds?: readonly string[]
}

function primaryWorktreeIds(
  rows: readonly Worktree[],
  filters: WorkspaceRowFilters,
  facts: WorkspaceRowFactReader<Worktree>
): string[] {
  // Repository and host choices pick which projects are on screen, so they still bound the primaries.
  const scopeOnly: WorkspaceRowFilters = {
    ...NO_WORKSPACE_ROW_FILTERS,
    filterRepoIds: filters.filterRepoIds,
    visibleHostIds: filters.visibleHostIds,
    hideWorkspacesFromOtherDevices: filters.hideWorkspacesFromOtherDevices
  }
  return filterWorkspaceRows(rows, scopeOnly, facts)
    .filter((worktree) => facts.isMainWorktree(worktree))
    .map((worktree) => worktree.id)
}

/** Fork: tag and Linear project filters, and the primary worktree that outlives every filter. */
export function applyForkWorktreeFilters(
  rows: Worktree[],
  opts: ForkWorktreeFilterOptions,
  filters: WorkspaceRowFilters,
  facts: WorkspaceRowFactReader<Worktree>
): { rows: Worktree[]; forcedVisibleWorktreeIds: readonly string[] | undefined } {
  const tagFilter = opts.worktreeTagFilter ?? []
  const projectFilter = opts.worktreeLinearProjectFilter ?? []
  const primaryIds = opts.alwaysShowPrimaryWorktree ? primaryWorktreeIds(rows, filters, facts) : []
  const filtered =
    tagFilter.length > 0 || projectFilter.length > 0
      ? rows.filter(
          (worktree) =>
            primaryIds.includes(worktree.id) ||
            (worktreeMatchesTagFilter(worktree, tagFilter) &&
              worktreeMatchesLinearProjectFilter(worktree, projectFilter))
        )
      : rows
  return {
    rows: filtered,
    forcedVisibleWorktreeIds:
      primaryIds.length > 0
        ? [...(opts.forcedVisibleWorktreeIds ?? []), ...primaryIds]
        : opts.forcedVisibleWorktreeIds
  }
}
