import type { AppState } from '@/store/types'
import { getIndexedRepoMap } from '@/store/worktree-repo-index'
import { selectWorktreesByRepo } from '@/store/workspace-record-selectors'
import {
  getLiveAgentStatusByWorktreeId,
  hasActiveWorkspaceActivity
} from '@/lib/worktree-activity-state'
import { hasWorktreeSleepIntent } from '@/lib/worktree-sleep-intent'
import { sleepHiddenWorkspacesEnabled } from '@/lib/sleep-hidden-workspaces-setting'
import { ALL_EXECUTION_HOSTS_SCOPE } from '../../../../shared/execution-host'
import { getPairedDeviceIdsByEnvironment } from '../../../../shared/workspace-creator-visibility'
import { computeVisibleWorktrees } from './compute-visible-worktrees'
import { computeRenderedSidebarWorktrees } from './rendered-sidebar-worktree-order'
import { buildVisibleWorktreeOptionsFromState } from './visible-worktree-options-from-state'
import { collectTwinHostsAlsoSlept } from './sleep-twin-confirmation'
import {
  getVisibleWorkspaceHostIdSet,
  worktreeMatchesVisibleHost
} from './visible-worktree-host-scope'

export const HIDDEN_WORKSPACE_SLEEP_GRACE_MS = 60_000

/** Awake workspaces with no card in the sidebar: filtered out, or inside a collapsed group. */
export function selectHiddenAwakeWorktreeIds(state: AppState, nowMs: number): string[] {
  if (
    !sleepHiddenWorkspacesEnabled(state.settings) ||
    !state.settings ||
    !state.persistedUIReady ||
    !state.workspaceSessionReady
  ) {
    return []
  }
  const worktreesByRepo = selectWorktreesByRepo(state)
  const repoMap = getIndexedRepoMap(state.repos)
  // Why: "Hide sleeping" only drops workspaces that are already idle, so it never decides what to sleep.
  const options = {
    ...buildVisibleWorktreeOptionsFromState(state, repoMap),
    showSleepingWorkspaces: true
  }
  const visibleHostIds = getVisibleWorkspaceHostIdSet(state)
  const shown = computeVisibleWorktrees(worktreesByRepo, [], options).filter((worktree) =>
    worktreeMatchesVisibleHost(worktree, visibleHostIds, repoMap, options.defaultHostId)
  )
  const renderedIds = new Set(computeRenderedSidebarWorktrees(state, shown).map((w) => w.id))
  // Why: workspaces from other devices are hidden for being someone else's, not to be slept.
  const candidates = computeVisibleWorktrees(worktreesByRepo, [], {
    ...options,
    filterRepoIds: [],
    hideDefaultBranchWorkspace: false,
    hideAutomationGeneratedWorkspaces: false,
    hideCliCreatedWorkspaces: false,
    hideDetachedHeadWorkspaces: false,
    hideTemporaryCheckoutWorkspaces: false,
    worktreeTagFilter: [],
    worktreeLinearProjectFilter: [],
    hideWorkspacesFromOtherDevices: true,
    pairedDeviceIdsByEnvironment: getPairedDeviceIdsByEnvironment(
      state.runtimeEnvironments,
      state.runtimeStatusByEnvironmentId
    ),
    workspaceHostScope: ALL_EXECUTION_HOSTS_SCOPE,
    visibleWorkspaceHostIds: null
  })
  const liveAgents = getLiveAgentStatusByWorktreeId(
    state.agentStatusByPaneKey,
    state.tabsByWorktree,
    nowMs
  )
  return (
    candidates
      .filter(
        ({ id }) =>
          !renderedIds.has(id) &&
          id !== state.activeWorktreeId &&
          !liveAgents.has(id) &&
          !hasWorktreeSleepIntent(id) &&
          hasActiveWorkspaceActivity(
            id,
            options.tabsByWorktree,
            options.ptyIdsByTabId,
            options.browserTabsByWorktree,
            options.worktreeIdsWithLiveAgent,
            options.worktreeIdsWithStructuredChat
          )
      )
      // Why: sleeping a twin also sleeps its copies on other hosts, which the manual Sleep confirms first.
      .filter((worktree) => collectTwinHostsAlsoSlept(state, [worktree]).length === 0)
      .map(({ id }) => id)
  )
}

export type HiddenSleepTracker = {
  hiddenSinceById: Map<string, number>
  /** Sent to sleep; not retried until shown again, so a failing host is not hammered. */
  attemptedIds: Set<string>
}

export function createHiddenSleepTracker(): HiddenSleepTracker {
  return { hiddenSinceById: new Map(), attemptedIds: new Set() }
}

/** Ids hidden for the whole grace window, so collapsing a group for a moment sleeps nothing. */
export function takeDueHiddenWorkspaces(
  tracker: HiddenSleepTracker,
  hiddenAwakeIds: readonly string[],
  nowMs: number
): string[] {
  const hidden = new Set(hiddenAwakeIds)
  for (const id of tracker.hiddenSinceById.keys()) {
    if (!hidden.has(id)) {
      tracker.hiddenSinceById.delete(id)
      tracker.attemptedIds.delete(id)
    }
  }
  const due: string[] = []
  for (const id of hidden) {
    const since = tracker.hiddenSinceById.get(id)
    if (since === undefined) {
      tracker.hiddenSinceById.set(id, nowMs)
    } else if (nowMs - since >= HIDDEN_WORKSPACE_SLEEP_GRACE_MS && !tracker.attemptedIds.has(id)) {
      tracker.attemptedIds.add(id)
      due.push(id)
    }
  }
  return due
}
