import { describe, expect, it } from 'vitest'
import type { Worktree } from '../../../../../../shared/worktree/types'
import { preserveConcurrentTags } from './preserve-concurrent-tags'

function worktree(tags?: string[]): Worktree {
  return {
    id: 'repo::/wt',
    repoId: 'repo',
    path: '/wt',
    head: 'abc',
    branch: 'refs/heads/wt',
    isBare: false,
    isMainWorktree: false,
    displayName: 'wt',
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

const all = () => true

describe('preserveConcurrentTags', () => {
  it('keeps a tag edit made while the refresh was in flight', () => {
    const [merged] = preserveConcurrentTags([worktree()], [worktree()], [worktree(['human'])], all)
    expect(merged?.tags).toEqual(['human'])
  })

  it('keeps a cleared tag list made while the refresh was in flight', () => {
    const [merged] = preserveConcurrentTags(
      [worktree(['human'])],
      [worktree(['human'])],
      [worktree([])],
      all
    )
    expect(merged?.tags ?? []).toEqual([])
  })

  it('takes the host’s tags when they changed elsewhere, such as from the CLI', () => {
    const [merged] = preserveConcurrentTags(
      [worktree(['review'])],
      [worktree()],
      [worktree(['human'])],
      all
    )
    expect(merged?.tags).toEqual(['review'])
  })

  it('takes the host’s tags when nothing changed locally', () => {
    const [merged] = preserveConcurrentTags([worktree(['review'])], [worktree()], [worktree()], all)
    expect(merged?.tags).toEqual(['review'])
  })
})
