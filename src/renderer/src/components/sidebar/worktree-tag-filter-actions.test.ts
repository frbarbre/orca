import { describe, expect, it, vi } from 'vitest'
import { clearSidebarFilters, type SidebarFilterSetters } from './sidebar-filter-actions'
import { revealWorktreeTagFilter, toggleTag } from './worktree-tag-filter-actions'

const unfiltered = {
  showSleepingWorkspaces: true,
  filterRepoIds: [],
  hideDefaultBranchWorkspace: false,
  hideAutomationGeneratedWorkspaces: false,
  hideCliCreatedWorkspaces: false,
  hideDetachedHeadWorkspaces: false,
  hideWorkspacesFromOtherDevices: false
}

describe('toggleTag', () => {
  it('adds a missing tag and removes a present one, ignoring case', () => {
    expect(toggleTag(['human'], 'generated')).toEqual(['human', 'generated'])
    expect(toggleTag(['human', 'Generated'], 'generated')).toEqual(['human'])
  })
})

describe('clearing sidebar filters', () => {
  it('drops the tag filter along with the shared filters', () => {
    const setWorktreeTagFilter = vi.fn()
    clearSidebarFilters(unfiltered, {
      worktreeTagFilter: ['generated'],
      setWorktreeTagFilter
    } as unknown as SidebarFilterSetters)
    expect(setWorktreeTagFilter).toHaveBeenCalledWith([])
  })

  it('writes nothing when no tag is selected', () => {
    const setWorktreeTagFilter = vi.fn()
    clearSidebarFilters(unfiltered, {
      worktreeTagFilter: [],
      setWorktreeTagFilter
    } as unknown as SidebarFilterSetters)
    expect(setWorktreeTagFilter).not.toHaveBeenCalled()
  })
})

describe('revealWorktreeTagFilter', () => {
  it('lifts the tag filter when it hides the worktree being revealed', () => {
    const setWorktreeTagFilter = vi.fn()
    revealWorktreeTagFilter(
      { worktreeTagFilter: ['generated'], setWorktreeTagFilter },
      { tags: ['human'] }
    )
    expect(setWorktreeTagFilter).toHaveBeenCalledWith([])
  })

  it('keeps the tag filter when the worktree already matches it', () => {
    const setWorktreeTagFilter = vi.fn()
    revealWorktreeTagFilter(
      { worktreeTagFilter: ['generated'], setWorktreeTagFilter },
      { tags: ['generated'] }
    )
    expect(setWorktreeTagFilter).not.toHaveBeenCalled()
  })
})
