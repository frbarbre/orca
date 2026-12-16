import { useState } from 'react'
import { GitMerge } from 'lucide-react'
import { toast } from 'sonner'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import type { PRInfo } from '../../../../shared/github/pull-request-types'
import type { Repo } from '../../../../shared/repo-types'
import type { Worktree } from '../../../../shared/worktree/types'
import { resolveGitHubPRMergeMethods } from '../../../../shared/github/pull-request-merge-methods'
import { setGitHubHostedReviewAutoMerge } from '@/components/right-sidebar/hosted-review-github-actions'
import {
  armStackAutoMerge,
  disarmStackAutoMerge,
  readArmedStackAutoMerges,
  useArmedStackAutoMerge
} from '@/lib/stack-auto-merge-arming'
import { advanceArmedStackAutoMerge } from '@/lib/stack-auto-merge-run'
import { worktreeCardBranch, worktreeCardReviewCacheKeys } from './worktree-card-review-resolution'

function canToggleAutoMerge(pr: PRInfo | null | undefined): pr is PRInfo {
  if (!pr || pr.inMergeQueue === true) {
    return false
  }
  // A stacked draft can be armed: Orca waits until it is ready, GitHub refuses drafts outright.
  return pr.state === 'open' || (pr.state === 'draft' && Boolean(pr.stack))
}

export function WorktreeAutoMergeMenuItem({
  worktree,
  repo,
  disabled
}: {
  worktree: Worktree
  repo: Repo
  disabled: boolean
}): React.JSX.Element | null {
  const settings = useAppStore((s) => s.settings)
  const fetchPRForBranch = useAppStore((s) => s.fetchPRForBranch)
  const { prCacheKey } = worktreeCardReviewCacheKeys(worktree, repo, settings)
  const pr = useAppStore((s) => (prCacheKey ? s.prCache?.[prCacheKey]?.data : undefined))
  const armedPRNumber = useArmedStackAutoMerge(worktree.id)
  const [pending, setPending] = useState(false)
  if (!canToggleAutoMerge(pr)) {
    return null
  }
  const isStack = Boolean(pr.stack)
  const enabled = isStack ? armedPRNumber === pr.number : pr.autoMergeEnabled === true

  const refreshPR = (): Promise<PRInfo | null> =>
    fetchPRForBranch(repo.path, worktreeCardBranch(worktree), {
      force: true,
      repoId: repo.id,
      worktreeId: worktree.id,
      linkedPRNumber: worktree.linkedPR ?? null
    }).catch(() => null)

  const toggleStack = async (): Promise<void> => {
    if (enabled) {
      disarmStackAutoMerge(worktree.id)
      return
    }
    armStackAutoMerge(worktree.id, pr.number)
    const fresh = await refreshPR()
    const current = fresh?.number === pr.number ? fresh : pr
    await advanceArmedStackAutoMerge({ repo, worktreeId: worktree.id, pr: current })
    if (readArmedStackAutoMerges()[worktree.id] === pr.number) {
      toast.success(
        translate(
          'auto.components.sidebar.WorktreeContextMenu.stackAutoMergeArmed',
          'Orca will merge the stack through #{{pr}} once it is ready',
          { pr: pr.number }
        )
      )
    }
  }

  const toggleGitHub = async (): Promise<void> => {
    const result = await setGitHubHostedReviewAutoMerge({
      repo,
      prNumber: pr.number,
      enabled: !enabled,
      method: enabled
        ? undefined
        : resolveGitHubPRMergeMethods(pr.mergeMethodSettings ?? null).defaultMethod,
      prRepo: pr.prRepo ?? null
    }).catch((err: unknown) => ({
      ok: false as const,
      error: err instanceof Error ? err.message : String(err)
    }))
    if (!result.ok) {
      toast.error(result.error)
    }
    await refreshPR()
  }

  const handleSelect = (): void => {
    setPending(true)
    void (isStack ? toggleStack() : toggleGitHub()).finally(() => setPending(false))
  }

  return (
    <DropdownMenuItem onSelect={handleSelect} disabled={disabled || pending}>
      <GitMerge className="size-3.5" />
      {enabled
        ? translate(
            'auto.components.sidebar.WorktreeContextMenu.disableAutoMerge',
            'Disable auto-merge'
          )
        : translate(
            'auto.components.sidebar.WorktreeContextMenu.enableAutoMerge',
            'Enable auto-merge'
          )}
    </DropdownMenuItem>
  )
}
