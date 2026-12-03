import { describe, expect, it } from 'vitest'
import { computeVisibleWorktreeIds } from './compute-visible-worktrees'
import type { Repo } from '../../../../shared/repo-types'
import type { Worktree } from '../../../../shared/worktree/types'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host'

function makeWorktree(id: string, tags?: string[]): Worktree {
  return {
    id,
    repoId: 'repo1',
    path: `/work/${id}`,
    head: 'abc123',
    branch: `refs/heads/${id}`,
    isBare: false,
    isMainWorktree: false,
    displayName: id,
    comment: '',
    linkedIssue: null,
    linkedPR: null,
    linkedLinearIssue: null,
    isArchived: false,
    isUnread: false,
    isPinned: false,
    sortOrder: 0,
    lastActivityAt: 0,
    ...(tags ? { tags } : {})
  }
}

const repoMap = new Map<string, Repo>([
  ['repo1', { id: 'repo1', path: '/repo1', displayName: 'Repo 1', badgeColor: '#000', addedAt: 0 }]
])

type VisibleOptions = Parameters<typeof computeVisibleWorktreeIds>[2]

function visibleIds(worktreeTagFilter: string[]): string[] {
  const worktrees = [
    makeWorktree('generated', ['generated']),
    makeWorktree('human', ['Human']),
    makeWorktree('both', ['generated', 'human']),
    makeWorktree('untagged')
  ]
  const options: VisibleOptions = {
    filterRepoIds: [],
    showSleepingWorkspaces: true,
    tabsByWorktree: {},
    ptyIdsByTabId: {},
    browserTabsByWorktree: {},
    worktreeIdsWithLiveAgent: new Set(),
    hideDefaultBranchWorkspace: false,
    hideAutomationGeneratedWorkspaces: false,
    hideCliCreatedWorkspaces: false,
    hideDetachedHeadWorkspaces: false,
    hideWorkspacesFromOtherDevices: false,
    pairedDeviceIdsByEnvironment: new Map(),
    repoMap,
    workspaceHostScope: 'all',
    defaultHostId: LOCAL_EXECUTION_HOST_ID,
    worktreeLineageById: {},
    worktreeTagFilter
  }
  return computeVisibleWorktreeIds(
    { repo1: worktrees },
    worktrees.map((w) => w.id),
    options
  )
}

describe('worktree tag filter', () => {
  it('shows every worktree when no tag is selected', () => {
    expect(visibleIds([])).toEqual(['generated', 'human', 'both', 'untagged'])
  })

  it('shows only worktrees with the one selected tag', () => {
    expect(visibleIds(['generated'])).toEqual(['generated', 'both'])
  })

  it('shows worktrees with any of several selected tags', () => {
    expect(visibleIds(['generated', 'human'])).toEqual(['generated', 'human', 'both'])
  })
})
