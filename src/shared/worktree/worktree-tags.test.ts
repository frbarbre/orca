import { describe, expect, it } from 'vitest'
import {
  collectKnownWorktreeTags,
  normalizeWorktreeTags,
  planWorktreeTagRemoval,
  planWorktreeTagRename,
  planWorktreeTagToggle,
  renameWorktreeTagColor,
  renameWorktreeTagIn,
  resolveWorktreeTagColor,
  withWorktreeTagColor,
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

describe('resolveWorktreeTagColor', () => {
  it('uses the chosen colour for the tag whatever its case, else the name colour', () => {
    const colors = { generated: '#123456' }
    expect(resolveWorktreeTagColor('Generated', colors)).toBe('#123456')
    expect(resolveWorktreeTagColor('human', colors)).toBe(worktreeTagColor('human'))
  })
})

describe('withWorktreeTagColor', () => {
  it('stores a colour under the lower-case tag and drops it on reset', () => {
    const colors = withWorktreeTagColor({}, 'Generated', '#123456')
    expect(colors).toEqual({ generated: '#123456' })
    expect(withWorktreeTagColor(colors, 'generated', null)).toEqual({})
  })
})

describe('planWorktreeTagRename', () => {
  it('renames the tag in place on every worktree carrying it, ignoring case', () => {
    const a = { id: 'a', tags: ['human', 'Bug', 'perf'] }
    const b = { id: 'b', tags: ['human'] }
    expect(planWorktreeTagRename([a, b], 'bug', 'defect')).toEqual([
      { worktree: a, tags: ['human', 'defect', 'perf'] }
    ])
  })

  it('merges into a tag the worktree already carries', () => {
    const a = { id: 'a', tags: ['bug', 'defect'] }
    expect(planWorktreeTagRename([a], 'bug', 'Defect')).toEqual([{ worktree: a, tags: ['Defect'] }])
  })

  it('changes only the case of a tag', () => {
    const a = { id: 'a', tags: ['bug'] }
    expect(planWorktreeTagRename([a], 'bug', 'Bug')).toEqual([{ worktree: a, tags: ['Bug'] }])
  })
})

describe('planWorktreeTagRemoval', () => {
  it('drops the tag from every worktree carrying it', () => {
    const a = { id: 'a', tags: ['Bug', 'perf'] }
    const b = { id: 'b', tags: ['perf'] }
    expect(planWorktreeTagRemoval([a, b], 'bug')).toEqual([{ worktree: a, tags: ['perf'] }])
  })
})

describe('renameWorktreeTagIn', () => {
  it('renames the tag in a tag list and drops a duplicate it creates', () => {
    expect(renameWorktreeTagIn(['bug', 'perf', 'defect'], 'Bug', 'defect')).toEqual([
      'defect',
      'perf'
    ])
    expect(renameWorktreeTagIn(['perf'], 'bug', 'defect')).toEqual(['perf'])
  })
})

describe('renameWorktreeTagColor', () => {
  it('moves the chosen colour to the new name', () => {
    expect(renameWorktreeTagColor({ bug: '#123456' }, 'Bug', 'Defect')).toEqual({
      defect: '#123456'
    })
    expect(renameWorktreeTagColor({ perf: '#123456' }, 'bug', 'defect')).toEqual({
      perf: '#123456'
    })
  })
})
