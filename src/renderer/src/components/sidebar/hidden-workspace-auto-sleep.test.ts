import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultSettings } from '../../../../shared/constants'
import { createTabsSliceMockApi } from '../../store/slices/tabs-slice-test-harness'
import { createTestStore, makeWorktree, TEST_REPO } from '../../store/slices/store-test-helpers'
import {
  createHiddenSleepTracker,
  HIDDEN_WORKSPACE_SLEEP_GRACE_MS,
  selectHiddenAwakeWorktreeIds,
  takeDueHiddenWorkspaces
} from './hidden-workspace-auto-sleep'

vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }))

createTabsSliceMockApi()

const TAGGED = 'repo1::/tmp/tagged'
const UNTAGGED = 'repo1::/tmp/untagged'
const IDLE = 'repo1::/tmp/idle'
const NOW = 1_700_000_000_000

let store: ReturnType<typeof createTestStore>

function awake(...ids: string[]) {
  return {
    tabsByWorktree: Object.fromEntries(
      ids.map((id) => [id, [{ id: `tab-${id}`, worktreeId: id }]])
    ),
    ptyIdsByTabId: Object.fromEntries(ids.map((id) => [`tab-${id}`, [`pty-${id}`]]))
  }
}

function hidden(): string[] {
  return [...selectHiddenAwakeWorktreeIds(store.getState(), NOW)].sort()
}

beforeEach(() => {
  store = createTestStore()
  store.setState({
    repos: [TEST_REPO],
    worktreesByRepo: {
      repo1: [
        makeWorktree({ id: TAGGED, repoId: 'repo1', path: '/tmp/tagged', tags: ['human'] }),
        makeWorktree({ id: UNTAGGED, repoId: 'repo1', path: '/tmp/untagged' }),
        makeWorktree({ id: IDLE, repoId: 'repo1', path: '/tmp/idle' })
      ]
    },
    settings: getDefaultSettings('/tmp'),
    persistedUIReady: true,
    workspaceSessionReady: true,
    groupBy: 'repo',
    ...(awake(TAGGED, UNTAGGED) as object)
  } as never)
})

describe('selectHiddenAwakeWorktreeIds', () => {
  it('picks nothing while every awake workspace is shown', () => {
    expect(hidden()).toEqual([])
  })

  it('picks awake workspaces the tag filter hides, never ones already asleep', () => {
    store.setState({ worktreeTagFilter: ['human'] })
    expect(hidden()).toEqual([UNTAGGED])
  })

  it('picks awake workspaces inside a collapsed group', () => {
    store.setState({ collapsedGroups: new Set(['project:repo:repo1']) })
    expect(hidden()).toEqual([TAGGED, UNTAGGED])
  })

  it('keeps the open workspace and one with a running agent awake', () => {
    store.setState({
      collapsedGroups: new Set(['project:repo:repo1']),
      activeWorktreeId: TAGGED,
      agentStatusByPaneKey: {
        [`tab-${UNTAGGED}:1`]: {
          state: 'working',
          paneKey: `tab-${UNTAGGED}:1`,
          tabId: `tab-${UNTAGGED}`,
          worktreeId: UNTAGGED,
          updatedAt: NOW,
          stateStartedAt: NOW,
          prompt: ''
        }
      }
    } as never)
    expect(hidden()).toEqual([])
  })

  it('picks nothing when the setting is off or before the session hydrates', () => {
    store.setState({ worktreeTagFilter: ['human'] })
    store.setState({ settings: { ...getDefaultSettings('/tmp'), sleepHiddenWorkspaces: false } })
    expect(hidden()).toEqual([])
    store.setState({ settings: getDefaultSettings('/tmp'), workspaceSessionReady: false })
    expect(hidden()).toEqual([])
  })
})

describe('takeDueHiddenWorkspaces', () => {
  it('releases a workspace only after it stayed hidden through the grace window', () => {
    const tracker = createHiddenSleepTracker()
    expect(takeDueHiddenWorkspaces(tracker, ['a'], 0)).toEqual([])
    expect(takeDueHiddenWorkspaces(tracker, ['a'], HIDDEN_WORKSPACE_SLEEP_GRACE_MS - 1)).toEqual([])
    expect(takeDueHiddenWorkspaces(tracker, ['a'], HIDDEN_WORKSPACE_SLEEP_GRACE_MS)).toEqual(['a'])
  })

  it('restarts the window when the workspace is shown again', () => {
    const tracker = createHiddenSleepTracker()
    takeDueHiddenWorkspaces(tracker, ['a'], 0)
    takeDueHiddenWorkspaces(tracker, [], 10)
    expect(takeDueHiddenWorkspaces(tracker, ['a'], HIDDEN_WORKSPACE_SLEEP_GRACE_MS)).toEqual([])
  })

  it('does not retry a workspace that stayed awake after its sleep until it is shown again', () => {
    const tracker = createHiddenSleepTracker()
    takeDueHiddenWorkspaces(tracker, ['a'], 0)
    expect(takeDueHiddenWorkspaces(tracker, ['a'], HIDDEN_WORKSPACE_SLEEP_GRACE_MS)).toEqual(['a'])
    expect(takeDueHiddenWorkspaces(tracker, ['a'], 10 * HIDDEN_WORKSPACE_SLEEP_GRACE_MS)).toEqual(
      []
    )
    takeDueHiddenWorkspaces(tracker, [], 11 * HIDDEN_WORKSPACE_SLEEP_GRACE_MS)
    takeDueHiddenWorkspaces(tracker, ['a'], 12 * HIDDEN_WORKSPACE_SLEEP_GRACE_MS)
    expect(takeDueHiddenWorkspaces(tracker, ['a'], 13 * HIDDEN_WORKSPACE_SLEEP_GRACE_MS)).toEqual([
      'a'
    ])
  })
})
