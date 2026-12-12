import { describe, expect, it } from 'vitest'
import {
  DEFAULT_WORKTREE_CARD_PROPERTIES,
  normalizeWorktreeCardProperties
} from './card-properties'

describe('linear-project card property', () => {
  it('survives normalisation once switched on', () => {
    expect(normalizeWorktreeCardProperties(['status', 'linear-project'])).toContain(
      'linear-project'
    )
  })

  it('stays off until toggled on', () => {
    expect(normalizeWorktreeCardProperties(DEFAULT_WORKTREE_CARD_PROPERTIES)).not.toContain(
      'linear-project'
    )
  })
})
