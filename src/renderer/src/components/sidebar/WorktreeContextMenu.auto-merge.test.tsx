/**
 * @vitest-environment happy-dom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Worktree } from '../../../../shared/worktree/types'
import type { PRInfo } from '../../../../shared/github/pull-request-types'
import { getGitHubPRCacheKey } from '../../../../shared/github/github-cache-key'
import { TooltipProvider } from '@/components/ui/tooltip'
import { readArmedStackAutoMerges } from '@/lib/stack-auto-merge-arming'
import WorktreeContextMenu from './WorktreeContextMenu'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const REPO = { id: 'repo', name: 'repo', displayName: 'repo', path: '/repo', projectGroupId: null }
const settings = { activeRuntimeEnvironmentId: null, openInApplications: [] }
const PR_CACHE_KEY = getGitHubPRCacheKey(
  REPO.path,
  REPO.id,
  'feature/auth-race',
  settings,
  undefined,
  undefined,
  true
)

const fetchPRForBranch = vi.fn(async () => null)
const state = {
  unifiedTabsByWorktree: {},
  updateWorktreeMeta: vi.fn(),
  setWorktreesPinnedAndReveal: vi.fn(),
  workspaceStatuses: [],
  openModal: vi.fn(),
  projectGroups: [],
  createProjectGroup: vi.fn(),
  moveProjectToGroup: vi.fn(),
  deleteStateByWorktreeId: {},
  worktreeLineageById: {},
  workspaceLineageByChildKey: {},
  updateWorktreeLineage: vi.fn(),
  tabsByWorktree: {},
  ptyIdsByTabId: {},
  browserTabsByWorktree: {},
  keybindings: {},
  settings,
  prCache: {} as Record<string, { data: PRInfo | null; fetchedAt: number }>,
  fetchPRForBranch,
  openSettingsPage: vi.fn(),
  openSettingsTarget: vi.fn()
}

vi.mock('@/store', () => ({
  useAppStore: Object.assign((selector: (s: typeof state) => unknown) => selector(state), {
    getState: () => state
  })
}))

vi.mock('@/store/selectors', () => ({
  useAllWorktrees: () => [],
  useRepoById: (repoId?: string) => (repoId ? REPO : undefined),
  useRepoMap: () => new Map(),
  useWorktreeMap: () => new Map()
}))

vi.mock('@/i18n/i18n', () => ({
  translate: (_key: string, fallback: string, values?: Record<string, unknown>) =>
    fallback.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(values?.[name] ?? '')),
  i18n: { language: 'en', on: () => {}, off: () => {} }
}))

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

vi.mock('./ProjectGroupNameDialog', () => ({ ProjectGroupNameDialog: () => null }))
vi.mock('./WorktreeParentPickerPopover', () => ({ WorktreeParentPickerPopover: () => null }))
vi.mock('./WorktreeOpenInMenu', () => ({ WorktreeOpenInSubMenu: () => null }))
vi.mock('./WorktreeTagsMenuItems', () => ({ WorktreeTagsMenuItems: () => null }))

const setPRAutoMerge = vi.fn(async () => ({ ok: true }))
const mergePR = vi.fn(async () => ({ ok: true }))
const mounted: { container: HTMLDivElement; root: Root }[] = []

beforeEach(() => {
  setPRAutoMerge.mockClear()
  mergePR.mockClear()
  fetchPRForBranch.mockClear()
  toast.success.mockClear()
  toast.error.mockClear()
  window.localStorage.clear()
  state.prCache = {}
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: { ui: { writeClipboardText: vi.fn() }, gh: { setPRAutoMerge, mergePR } }
  })
})

afterEach(() => {
  for (const { root, container } of mounted) {
    act(() => root.unmount())
    container.remove()
  }
  mounted.length = 0
})

const WORKTREE = {
  id: 'repo::wt-1',
  repoId: 'repo',
  displayName: 'Fix authentication race',
  branch: 'refs/heads/feature/auth-race',
  path: '/path/to/wt-1',
  isMainWorktree: false
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the menu reads only the fields set here.
} as Worktree

function pr(overrides: Partial<PRInfo> = {}): PRInfo {
  return {
    number: 42,
    title: 'Fix authentication race',
    state: 'open',
    url: 'https://github.com/o/r/pull/42',
    checksStatus: 'pending',
    updatedAt: '2026-12-17T00:00:00Z',
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'BLOCKED',
    ...overrides
  }
}

function stackedPR(entryOverrides: Record<string, unknown> = {}): PRInfo {
  return pr({
    stack: {
      number: 7,
      position: 2,
      size: 2,
      baseRefName: 'main',
      entries: [
        {
          position: 1,
          number: 41,
          title: 'Base',
          url: 'https://github.com/o/r/pull/41',
          state: 'open',
          checksStatus: 'pending',
          mergeable: 'MERGEABLE',
          mergeStateStatus: 'BLOCKED',
          ...entryOverrides
        },
        {
          position: 2,
          number: 42,
          title: 'Fix authentication race',
          url: 'https://github.com/o/r/pull/42',
          state: 'open',
          checksStatus: 'success',
          mergeable: 'MERGEABLE',
          mergeStateStatus: 'CLEAN'
        }
      ]
    }
  })
}

function openMenu(cachedPR: PRInfo | null): void {
  state.prCache = { [PR_CACHE_KEY]: { data: cachedPR, fetchedAt: 1 } }
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mounted.push({ container, root })
  act(() => {
    root.render(
      <TooltipProvider>
        <WorktreeContextMenu worktree={WORKTREE}>
          <div>Card</div>
        </WorktreeContextMenu>
      </TooltipProvider>
    )
  })
  const scope = container.querySelector('[data-worktree-context-menu-scope]')
  act(() => {
    scope?.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 })
    )
  })
}

function menuItem(label: string): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (element) => element.textContent === label
  )
}

async function clickMenuItem(label: string): Promise<void> {
  const item = menuItem(label)
  expect(item, `menu item "${label}"`).toBeTruthy()
  await act(async () => {
    item?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    item?.click()
  })
}

describe('WorktreeContextMenu auto-merge', () => {
  it('turns on GitHub auto-merge for a pull request outside a stack', async () => {
    openMenu(pr())

    await clickMenuItem('Enable auto-merge')

    expect(setPRAutoMerge).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ repoPath: '/repo', prNumber: 42, enabled: true })
    )
    expect(fetchPRForBranch).toHaveBeenCalledWith(
      '/repo',
      'feature/auth-race',
      expect.objectContaining({ force: true })
    )
  })

  it('turns off GitHub auto-merge when it is on', async () => {
    openMenu(pr({ autoMergeEnabled: true }))

    await clickMenuItem('Disable auto-merge')

    expect(setPRAutoMerge).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ prNumber: 42, enabled: false })
    )
  })

  it('arms a stacked pull request for Orca to merge once the stack below it is ready', async () => {
    openMenu(stackedPR())

    await clickMenuItem('Enable auto-merge')

    expect(setPRAutoMerge).not.toHaveBeenCalled()
    expect(mergePR).not.toHaveBeenCalled()
    expect(readArmedStackAutoMerges()).toEqual({ 'repo::wt-1': 42 })
    expect(toast.success).toHaveBeenCalledWith(
      'Orca will merge the stack through #42 once it is ready'
    )
  })

  it('disarms an armed stacked pull request', async () => {
    window.localStorage.setItem('orca.stackAutoMerge.armed', JSON.stringify({ 'repo::wt-1': 42 }))
    openMenu(stackedPR())

    await clickMenuItem('Disable auto-merge')

    expect(readArmedStackAutoMerges()).toEqual({})
  })

  it('merges a stack that is already ready instead of waiting', async () => {
    openMenu(stackedPR({ checksStatus: 'success', mergeStateStatus: 'CLEAN' }))

    await clickMenuItem('Enable auto-merge')

    expect(mergePR).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prNumber: 42 }))
    expect(readArmedStackAutoMerges()).toEqual({})
  })

  it.each([
    ['there is no pull request', null],
    ['the pull request is merged', pr({ state: 'merged' })],
    ['the pull request is in the merge queue', pr({ inMergeQueue: true })]
  ])('is hidden when %s', (_case, cachedPR) => {
    openMenu(cachedPR)

    expect(menuItem('Copy Path')).toBeTruthy()
    expect(menuItem('Enable auto-merge')).toBeUndefined()
    expect(menuItem('Disable auto-merge')).toBeUndefined()
  })
})
