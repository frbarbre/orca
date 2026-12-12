import { describe, expect, it } from 'vitest'
import { computeVisibleWorktreeIds } from './compute-visible-worktrees'
import type { Repo } from '../../../../shared/repo-types'
import type { Worktree } from '../../../../shared/worktree/types'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host'

function makeWorktree(id: string, overrides: Partial<Worktree> = {}): Worktree {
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
    ...overrides
  }
}

function inProject(id: string, issue: string, projectId: string): Worktree {
  return makeWorktree(id, {
    linkedLinearIssue: issue,
    linearProject: { issue, id: projectId, name: projectId }
  })
}

const repoMap = new Map<string, Repo>([
  ['repo1', { id: 'repo1', path: '/repo1', displayName: 'Repo 1', badgeColor: '#000', addedAt: 0 }],
  ['repo2', { id: 'repo2', path: '/repo2', displayName: 'Repo 2', badgeColor: '#000', addedAt: 0 }]
])

type VisibleOptions = Parameters<typeof computeVisibleWorktreeIds>[2]

const WORKTREES = [
  makeWorktree('main', { isMainWorktree: true, branch: 'refs/heads/main', tags: [] }),
  inProject('pdf', 'E-1', 'p-pdf'),
  inProject('staff', 'E-2', 'p-staff'),
  makeWorktree('stale', {
    linkedLinearIssue: 'E-9',
    linearProject: { issue: 'E-3', id: 'p-pdf', name: 'p-pdf' }
  }),
  makeWorktree('unlinked', { tags: ['human'] })
]
const OTHER_REPO = [makeWorktree('main2', { repoId: 'repo2', isMainWorktree: true })]

function visibleIds(overrides: Partial<VisibleOptions>): string[] {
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
    ...overrides
  }
  const all = [...WORKTREES, ...OTHER_REPO]
  return computeVisibleWorktreeIds(
    { repo1: WORKTREES, repo2: OTHER_REPO },
    all.map((w) => w.id),
    options
  )
}

describe('worktree Linear project filter', () => {
  it('shows every worktree when no project is selected', () => {
    expect(visibleIds({ worktreeLinearProjectFilter: [] })).toEqual([
      'main',
      'pdf',
      'staff',
      'stale',
      'unlinked',
      'main2'
    ])
  })

  it('shows only worktrees whose linked issue is in a selected project', () => {
    expect(visibleIds({ worktreeLinearProjectFilter: ['p-pdf'] })).toEqual(['pdf'])
    expect(visibleIds({ worktreeLinearProjectFilter: ['p-pdf', 'p-staff'] })).toEqual([
      'pdf',
      'staff'
    ])
  })
})

describe('always show primary worktree', () => {
  it('keeps every project’s primary worktree through the Linear project and tag filters', () => {
    expect(
      visibleIds({ worktreeLinearProjectFilter: ['p-staff'], alwaysShowPrimaryWorktree: true })
    ).toEqual(['main', 'staff', 'main2'])
    expect(visibleIds({ worktreeTagFilter: ['human'], alwaysShowPrimaryWorktree: true })).toEqual([
      'main',
      'unlinked',
      'main2'
    ])
  })

  it('keeps the primary worktree through the hide switches', () => {
    expect(
      visibleIds({ hideDefaultBranchWorkspace: true, alwaysShowPrimaryWorktree: true })
    ).toContain('main')
  })

  it('still honours the repository selection', () => {
    expect(
      visibleIds({
        filterRepoIds: ['repo1'],
        worktreeLinearProjectFilter: ['p-staff'],
        alwaysShowPrimaryWorktree: true
      })
    ).toEqual(['main', 'staff'])
  })

  it('is off unless switched on', () => {
    expect(visibleIds({ worktreeLinearProjectFilter: ['p-staff'] })).toEqual(['staff'])
  })
})
