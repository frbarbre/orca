import { describe, expect, it } from 'vitest'
import {
  collectKnownWorktreeTags,
  normalizeWorktreeTags,
  planWorktreeTagToggle,
  worktreeMatchesTagFilter,
  worktreesTagState,
  worktreeTagColor
} from './worktree-tags'

describe('normalizeWorktreeTags', () => {
  it('trims, drops blanks and keeps the first spelling of case-insensitive duplicates', () => {
    expect(normalizeWorktreeTags([' generated ', '', 'Human', 'human', '  ', 'generated'])).toEqual(
      ['generated', 'Human']
    )
  })

  it('treats non-arrays and non-strings as no tags', () => {
    expect(normalizeWorktreeTags(undefined)).toEqual([])
    expect(normalizeWorktreeTags('generated')).toEqual([])
    expect(normalizeWorktreeTags(['ok', 3, null])).toEqual(['ok'])
  })
})

describe('worktreeMatchesTagFilter', () => {
  it('shows every worktree when no tag is selected', () => {
    expect(worktreeMatchesTagFilter({}, [])).toBe(true)
    expect(worktreeMatchesTagFilter({ tags: ['generated'] }, [])).toBe(true)
  })

  it('shows worktrees carrying any selected tag, ignoring case', () => {
    expect(worktreeMatchesTagFilter({ tags: ['Generated'] }, ['generated'])).toBe(true)
    expect(worktreeMatchesTagFilter({ tags: ['human'] }, ['generated', 'human'])).toBe(true)
    expect(worktreeMatchesTagFilter({ tags: ['human'] }, ['generated'])).toBe(false)
    expect(worktreeMatchesTagFilter({}, ['generated'])).toBe(false)
  })
})

describe('tagging several worktrees at once', () => {
  const tagged: { id: string; tags?: string[] } = { id: 'a', tags: ['generated'] }
  const untagged: { id: string; tags?: string[] } = { id: 'b' }

  it('reports whether all, some or none of the worktrees carry a tag', () => {
    expect(worktreesTagState([tagged], 'Generated')).toBe(true)
    expect(worktreesTagState([tagged, untagged], 'generated')).toBe('indeterminate')
    expect(worktreesTagState([untagged], 'generated')).toBe(false)
  })

  it('adds the tag to the worktrees missing it when not all carry it', () => {
    expect(planWorktreeTagToggle([tagged, untagged], 'generated')).toEqual([
      { worktree: untagged, tags: ['generated'] }
    ])
  })

  it('removes the tag from every worktree when all carry it', () => {
    expect(
      planWorktreeTagToggle([tagged, { id: 'c', tags: ['Generated', 'human'] }], 'generated')
    ).toEqual([
      { worktree: tagged, tags: [] },
      { worktree: { id: 'c', tags: ['Generated', 'human'] }, tags: ['human'] }
    ])
  })
})

describe('worktreeTagColor', () => {
  it('gives a tag the same colour every time, whatever its case', () => {
    expect(worktreeTagColor('Generated')).toBe(worktreeTagColor('generated'))
    expect(worktreeTagColor('generated')).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('spreads different tags across the palette', () => {
    const colors = new Set(
      ['generated', 'human', 'review', 'perf', 'bug', 'spike'].map(worktreeTagColor)
    )
    expect(colors.size).toBeGreaterThan(3)
  })
})

describe('collectKnownWorktreeTags', () => {
  it('merges created tags with tags in use, sorted without duplicates', () => {
    expect(
      collectKnownWorktreeTags(
        ['review', 'Human'],
        [{ tags: ['human', 'generated'] }, {}, { tags: ['Alpha'] }]
      )
    ).toEqual(['Alpha', 'generated', 'Human', 'review'])
  })
})
