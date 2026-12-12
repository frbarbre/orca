import { describe, expect, it, vi } from 'vitest'
import type { LinearIssue } from '../../../shared/linear/issue-types'
import type { Worktree } from '../../../shared/worktree/types'
import { syncWorktreeLinearProjects } from './worktree-linear-project-sync'

function worktree(id: string, overrides: Partial<Worktree> = {}): Worktree {
  return {
    id,
    repoId: 'repo1',
    path: `/work/${id}`,
    head: 'abc',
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

function issue(project?: LinearIssue['project']): LinearIssue {
  return {
    id: 'uuid',
    identifier: 'E-1',
    title: 'Issue',
    url: 'https://linear.app/x/issue/E-1',
    state: { name: '', type: '', color: '' },
    team: { id: '', name: '', key: '' },
    labels: [],
    labelIds: [],
    priority: 0,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...(project ? { project } : {})
  }
}

const PDF = { id: 'p-pdf', name: 'Editor: PDF + Print', icon: 'Page', color: '#eb5757' }

function deps(worktrees: Worktree[], issues: Record<string, LinearIssue | null>) {
  return {
    worktrees,
    repos: [],
    fetchLinearIssue: vi.fn(async (id: string) => issues[id] ?? null),
    updateWorktreeMeta: vi.fn(async () => ({ ok: true as const }))
  }
}

describe('syncWorktreeLinearProjects', () => {
  it("saves each linked worktree's Linear project, including hidden ones", async () => {
    const d = deps([worktree('pdf', { linkedLinearIssue: 'E-1' }), worktree('plain')], {
      'E-1': issue(PDF)
    })
    await syncWorktreeLinearProjects(d, new Set())
    expect(d.fetchLinearIssue).toHaveBeenCalledTimes(1)
    expect(d.updateWorktreeMeta).toHaveBeenCalledWith('pdf', {
      linearProject: { issue: 'E-1', ...PDF }
    })
  })

  it('saves null when the linked issue sits outside any project', async () => {
    const d = deps([worktree('loose', { linkedLinearIssue: 'E-2' })], { 'E-2': issue() })
    await syncWorktreeLinearProjects(d, new Set())
    expect(d.updateWorktreeMeta).toHaveBeenCalledWith('loose', { linearProject: null })
  })

  it('does not write when the saved project is current, nor refetch an issue it already read', async () => {
    const saved = worktree('pdf', {
      linkedLinearIssue: 'E-1',
      linearProject: { issue: 'E-1', ...PDF }
    })
    const d = deps([saved], { 'E-1': issue(PDF) })
    const attempted = new Set<string>()
    await syncWorktreeLinearProjects(d, attempted)
    await syncWorktreeLinearProjects(d, attempted)
    expect(d.fetchLinearIssue).toHaveBeenCalledTimes(1)
    expect(d.updateWorktreeMeta).not.toHaveBeenCalled()
  })

  it('retries an issue whose fetch failed on the next sync', async () => {
    const d = deps([worktree('pdf', { linkedLinearIssue: 'E-1' })], {})
    d.fetchLinearIssue.mockRejectedValueOnce(new Error('offline'))
    const attempted = new Set<string>()
    await syncWorktreeLinearProjects(d, attempted)
    d.fetchLinearIssue.mockResolvedValueOnce(issue(PDF))
    await syncWorktreeLinearProjects(d, attempted)
    expect(d.updateWorktreeMeta).toHaveBeenCalledWith('pdf', {
      linearProject: { issue: 'E-1', ...PDF }
    })
  })
})
