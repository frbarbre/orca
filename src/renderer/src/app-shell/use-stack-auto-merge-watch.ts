import { useEffect } from 'react'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { findWorktreeById } from '@/store/github/worktree-refresh'
import {
  disarmStackAutoMerge,
  readArmedStackAutoMerges,
  subscribeArmedStackAutoMerges
} from '@/lib/stack-auto-merge-arming'
import { advanceArmedStackAutoMerge } from '@/lib/stack-auto-merge-run'
import {
  worktreeCardBranch,
  worktreeCardReviewCacheKeys
} from '@/components/sidebar/worktree-card-review-resolution'

const REFRESH_MS = 60_000

/** Fork: merges a stack armed from the workspace menu once every PR up to the armed one is ready. */
export function useStackAutoMergeWatch({ enabled }: { enabled: boolean }): void {
  useEffect(() => {
    if (!enabled) {
      return
    }
    const merging = new Set<string>()
    const refreshedAt = new Map<string, number>()
    const check = (state: AppState): void => {
      for (const [worktreeId, prNumber] of Object.entries(readArmedStackAutoMerges())) {
        const worktree = findWorktreeById(state, worktreeId)
        const repo = worktree ? state.repos.find((item) => item.id === worktree.repoId) : undefined
        if (!worktree || !repo || merging.has(worktreeId)) {
          continue
        }
        const { prCacheKey } = worktreeCardReviewCacheKeys(worktree, repo, state.settings)
        const pr = state.prCache?.[prCacheKey]?.data
        if (pr && pr.number !== prNumber) {
          disarmStackAutoMerge(worktreeId)
          continue
        }
        if (pr) {
          merging.add(worktreeId)
          void advanceArmedStackAutoMerge({ repo, worktreeId, pr }).finally(() =>
            merging.delete(worktreeId)
          )
        }
        if (!(worktreeId in readArmedStackAutoMerges())) {
          continue
        }
        if (Date.now() - (refreshedAt.get(worktreeId) ?? -Infinity) < REFRESH_MS) {
          continue
        }
        refreshedAt.set(worktreeId, Date.now())
        void state
          .fetchPRForBranch(repo.path, worktreeCardBranch(worktree), {
            force: true,
            repoId: repo.id,
            worktreeId,
            linkedPRNumber: worktree.linkedPR ?? null
          })
          .catch(() => refreshedAt.delete(worktreeId))
      }
    }
    check(useAppStore.getState())
    const timer = window.setInterval(() => check(useAppStore.getState()), REFRESH_MS)
    const unsubscribeArmed = subscribeArmedStackAutoMerges(() => check(useAppStore.getState()))
    const unsubscribeStore = useAppStore.subscribe((state, previous) => {
      if (state.prCache !== previous.prCache || state.repos !== previous.repos) {
        check(state)
      }
    })
    return () => {
      window.clearInterval(timer)
      unsubscribeArmed()
      unsubscribeStore()
    }
  }, [enabled])
}
