/**
 * @vitest-environment happy-dom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GitHubPRStackEntry, PRInfo } from '../../../shared/github/pull-request-types'
import { getGitHubPRCacheKey } from '../../../shared/github/github-cache-key'
import { armStackAutoMerge, readArmedStackAutoMerges } from '@/lib/stack-auto-merge-arming'
import { useStackAutoMergeWatch } from './use-stack-auto-merge-watch'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const REPO = { id: 'repo', name: 'repo', displayName: 'repo', path: '/repo' }
const WORKTREE = {
  id: 'repo::wt-1',
  repoId: 'repo',
  branch: 'refs/heads/feature/top',
  linkedPR: null
}
const settings = { activeRuntimeEnvironmentId: null }
const PR_CACHE_KEY = getGitHubPRCacheKey(
  REPO.path,
  REPO.id,
  'feature/top',
  settings,
  undefined,
  undefined,
  true
)

type Listener = (state: typeof store.state, previous: typeof store.state) => void
const store = vi.hoisted(() => ({
  state: {} as {
    repos: unknown[]
    settings: unknown
    prCache: Record<string, { data: unknown; fetchedAt: number }>
    fetchPRForBranch: (...args: unknown[]) => Promise<unknown>
  },
  listeners: new Set<(state: never, previous: never) => void>()
}))

vi.mock('@/store', () => ({
  useAppStore: {
    getState: () => store.state,
    subscribe: (listener: Listener) => {
      store.listeners.add(listener)
      return () => store.listeners.delete(listener)
    }
  }
}))

vi.mock('@/store/github/worktree-refresh', () => ({
  findWorktreeById: (_state: unknown, id: string) => (id === WORKTREE.id ? WORKTREE : null)
}))

vi.mock('@/i18n/i18n', () => ({
  translate: (_key: string, fallback: string) => fallback
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const fetchPRForBranch = vi.fn(async () => null)
const mergePR = vi.fn(async () => ({ ok: true }))
const mounted: Root[] = []

function entry(position: number, mergeStateStatus: string): GitHubPRStackEntry {
  return {
    position,
    number: 40 + position,
    title: `PR ${position}`,
    url: `https://github.com/o/r/pull/${40 + position}`,
    state: 'open',
    checksStatus: 'success',
    mergeable: 'MERGEABLE',
    mergeStateStatus
  }
}

function stackedPR(belowState: string, number = 42): PRInfo {
  return {
    number,
    title: 'Top',
    state: 'open',
    url: 'https://github.com/o/r/pull/42',
    checksStatus: 'success',
    updatedAt: '2026-12-17T00:00:00Z',
    mergeable: 'MERGEABLE',
    stack: {
      number: 7,
      position: 2,
      size: 2,
      baseRefName: 'main',
      entries: [entry(1, belowState), { ...entry(2, 'CLEAN'), number }]
    }
  }
}

function setCachedPR(pr: PRInfo): void {
  const previous = store.state
  store.state = { ...previous, prCache: { [PR_CACHE_KEY]: { data: pr, fetchedAt: 1 } } }
  for (const listener of store.listeners) {
    listener(store.state as never, previous as never)
  }
}

function Harness(): null {
  useStackAutoMergeWatch({ enabled: true })
  return null
}

async function mount(): Promise<void> {
  const root = createRoot(document.createElement('div'))
  mounted.push(root)
  await act(async () => root.render(<Harness />))
}

beforeEach(() => {
  window.localStorage.clear()
  fetchPRForBranch.mockClear()
  mergePR.mockClear()
  store.listeners.clear()
  store.state = { repos: [REPO], settings, prCache: {}, fetchPRForBranch }
  Object.defineProperty(window, 'api', { configurable: true, value: { gh: { mergePR } } })
})

afterEach(() => {
  for (const root of mounted) {
    act(() => root.unmount())
  }
  mounted.length = 0
})

describe('useStackAutoMergeWatch', () => {
  it('refreshes an armed stack that is not ready yet and keeps waiting', async () => {
    armStackAutoMerge(WORKTREE.id, 42)
    setCachedPR(stackedPR('BLOCKED'))

    await mount()

    expect(fetchPRForBranch).toHaveBeenCalledWith(
      '/repo',
      'feature/top',
      expect.objectContaining({ force: true, worktreeId: WORKTREE.id })
    )
    expect(mergePR).not.toHaveBeenCalled()
    expect(readArmedStackAutoMerges()).toEqual({ [WORKTREE.id]: 42 })
  })

  it('merges through the armed pull request once the stack below turns ready', async () => {
    armStackAutoMerge(WORKTREE.id, 42)
    setCachedPR(stackedPR('BLOCKED'))
    await mount()

    await act(async () => setCachedPR(stackedPR('CLEAN')))

    expect(mergePR).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ repoPath: '/repo', prNumber: 42 })
    )
    expect(readArmedStackAutoMerges()).toEqual({})
  })

  it('disarms when the branch now has a different pull request', async () => {
    armStackAutoMerge(WORKTREE.id, 42)
    setCachedPR(stackedPR('CLEAN', 99))

    await mount()

    expect(mergePR).not.toHaveBeenCalled()
    expect(readArmedStackAutoMerges()).toEqual({})
  })
})
