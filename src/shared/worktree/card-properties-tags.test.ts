import { describe, expect, it } from 'vitest'
import {
  DEFAULT_WORKTREE_CARD_PROPERTIES,
  normalizeWorktreeCardProperties
} from './card-properties'

describe('tags card property', () => {
  it('survives normalisation once switched on', () => {
    expect(normalizeWorktreeCardProperties(['status', 'tags'])).toContain('tags')
  })

  it('is on for new profiles', () => {
    expect(normalizeWorktreeCardProperties(DEFAULT_WORKTREE_CARD_PROPERTIES)).toContain('tags')
  })
})
