import { describe, expect, it } from 'vitest'
import type { GitHubPRStackEntry, PRInfo } from './pull-request-types'
import { resolveGitHubPRStackAutoMergeStep } from './pull-request-stack-auto-merge'

function entry(position: number, overrides: Partial<GitHubPRStackEntry> = {}): GitHubPRStackEntry {
  return {
    position,
    number: 100 + position,
    title: `PR ${position}`,
    url: `https://github.com/o/r/pull/${100 + position}`,
    state: 'open',
    checksStatus: 'success',
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'CLEAN',
    ...overrides
  }
}

function stackedPR(
  position: number,
  entries: GitHubPRStackEntry[],
  overrides: Partial<PRInfo> = {}
): Pick<PRInfo, 'number' | 'state' | 'stack'> {
  return {
    number: 100 + position,
    state: 'open',
    stack: { number: 7, position, size: entries.length, baseRefName: 'main', entries },
    ...overrides
  }
}

describe('resolveGitHubPRStackAutoMergeStep', () => {
  it('merges once every PR up to the armed one is ready', () => {
    expect(resolveGitHubPRStackAutoMergeStep(stackedPR(2, [entry(1), entry(2)]))).toBe('merge')
  })

  it('ignores PRs above the armed one', () => {
    const entries = [entry(1), entry(2), entry(3, { state: 'draft', mergeStateStatus: 'DRAFT' })]
    expect(resolveGitHubPRStackAutoMergeStep(stackedPR(2, entries))).toBe('merge')
  })

  it('skips PRs below that already merged', () => {
    const entries = [entry(1, { state: 'merged', mergeStateStatus: null }), entry(2)]
    expect(resolveGitHubPRStackAutoMergeStep(stackedPR(2, entries))).toBe('merge')
  })

  it.each([
    ['blocked', { mergeStateStatus: 'BLOCKED' }],
    ['a draft', { state: 'draft' as const }],
    ['unknown', { mergeStateStatus: null }]
  ])('waits while a PR below is %s', (_case, overrides) => {
    const entries = [entry(1, overrides), entry(2)]
    expect(resolveGitHubPRStackAutoMergeStep(stackedPR(2, entries))).toBe('wait')
  })

  it('waits while the stack details are still loading', () => {
    expect(
      resolveGitHubPRStackAutoMergeStep({
        number: 102,
        state: 'open',
        stack: { number: 7, position: 2, size: 2, baseRefName: 'main' }
      })
    ).toBe('wait')
  })

  it.each([
    ['the armed PR merged', stackedPR(2, [entry(1), entry(2)], { state: 'merged' })],
    ['the armed PR closed', stackedPR(2, [entry(1), entry(2)], { state: 'closed' })],
    ['a PR below is closed', stackedPR(2, [entry(1, { state: 'closed' }), entry(2)])],
    ['the stack is already queued', stackedPR(2, [entry(1), entry(2, { inMergeQueue: true })])],
    ['the PR left its stack', { number: 102, state: 'open' as const }]
  ])('is done when %s', (_case, pr) => {
    expect(resolveGitHubPRStackAutoMergeStep(pr)).toBe('done')
  })
})
