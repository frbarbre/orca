import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import type { PRInfo } from '../../../shared/github/pull-request-types'
import type { Repo } from '../../../shared/repo-types'
import { resolveGitHubPRMergeMethods } from '../../../shared/github/pull-request-merge-methods'
import { resolveGitHubPRStackAutoMergeStep } from '../../../shared/github/pull-request-stack-auto-merge'
import { mergeGitHubHostedReview } from '@/components/right-sidebar/hosted-review-github-actions'
import { disarmStackAutoMerge } from './stack-auto-merge-arming'

export async function advanceArmedStackAutoMerge(args: {
  repo: Repo
  worktreeId: string
  pr: PRInfo
}): Promise<void> {
  const step = resolveGitHubPRStackAutoMergeStep(args.pr)
  if (step === 'wait') {
    return
  }
  // Disarm before merging so a slow merge can never be started twice.
  disarmStackAutoMerge(args.worktreeId)
  if (step === 'done') {
    return
  }
  const prNumber = args.pr.number
  const result = await mergeGitHubHostedReview({
    repo: args.repo,
    prNumber,
    method: resolveGitHubPRMergeMethods(args.pr.mergeMethodSettings ?? null).defaultMethod,
    prRepo: args.pr.prRepo ?? null
  }).catch((err: unknown) => ({
    ok: false as const,
    error: err instanceof Error ? err.message : String(err)
  }))
  if (result.ok) {
    toast.success(
      translate('auto.lib.stackAutoMerge.merged', 'Auto-merging the stack through #{{pr}}', {
        pr: prNumber
      })
    )
    return
  }
  toast.error(
    translate(
      'auto.lib.stackAutoMerge.failed',
      'Could not auto-merge the stack through #{{pr}}: {{error}}',
      { pr: prNumber, error: result.error }
    )
  )
}
