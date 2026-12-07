import { useEffect } from 'react'
import { useAppStore } from '@/store'
import { isWebClientLocation } from '@/lib/web-client-location'
import { sleepHiddenWorkspacesEnabled } from '@/lib/sleep-hidden-workspaces-setting'
import {
  createHiddenSleepTracker,
  selectHiddenAwakeWorktreeIds,
  takeDueHiddenWorkspaces
} from './hidden-workspace-auto-sleep'
import { runSleepWorktrees } from './sleep-worktree-flow'

const CHECK_INTERVAL_MS = 15_000

/** Sleeps workspaces the sidebar keeps hidden, so filtered-out work stops using the machine. */
export function HiddenWorkspaceSleepGate(): null {
  const enabled = useAppStore((state) => sleepHiddenWorkspacesEnabled(state.settings))

  useEffect(() => {
    // Why: a web client's sidebar filters are its own and must not sleep the host's workspaces.
    if (!enabled || isWebClientLocation()) {
      return
    }
    const tracker = createHiddenSleepTracker()
    const timer = window.setInterval(() => {
      const now = Date.now()
      const due = takeDueHiddenWorkspaces(
        tracker,
        selectHiddenAwakeWorktreeIds(useAppStore.getState(), now),
        now
      )
      if (due.length > 0) {
        runSleepWorktrees(due).catch((error: unknown) =>
          console.warn('[hidden-workspace-sleep] sleep failed', { due, error })
        )
      }
    }, CHECK_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [enabled])

  return null
}
