import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReviewSnapshotPullRequest } from '../../../../shared/github/review-status-snapshot-types'
import {
  cloneDefaultWorkspaceStatusRuleConfig,
  type ReviewAgentView
} from '../../../../shared/workspace-status-rule-config'

const mocks = vi.hoisted(() => ({
  createWorktree: vi.fn(),
  ensureHooksConfirmed: vi.fn(),
  launchWorktreeBackgroundTerminals: vi.fn(),
  launchAgentBackgroundSession: vi.fn(),
  updateWorktreeMeta: vi.fn(),
  resolveBase: vi.fn(),
  openReviewWorkspaceLayout: vi.fn(),
  setTabViewMode: vi.fn(),
  preferClaudeWebForTab: vi.fn(),
  hideClaudeWeb: vi.fn()
}))

vi.mock('@/components/terminal-pane/claude-web-tab-preference', () => ({
  preferClaudeWebForTab: mocks.preferClaudeWebForTab
}))

vi.mock('@/components/terminal-pane/claude-web-view-state', () => ({
  claudeWebView: { hide: mocks.hideClaudeWeb }
}))

vi.mock('@/store', () => ({
  useAppStore: {
    getState: () => ({
      settings: null,
      repos: [{ id: 'repo-1', path: '/work/flowbasedk/flowbase' }],
      createWorktree: mocks.createWorktree,
      updateWorktreeMeta: mocks.updateWorktreeMeta,
      setTabViewMode: mocks.setTabViewMode,
      agentStatusByPaneKey: {},
      paneForegroundAgentByPaneKey: { 'agent-tab:leaf-1': 'claude' }
    }),
    subscribe: () => () => undefined
  }
}))
vi.mock('@/lib/github-pr-start-point', () => ({
  resolveGitHubPrStartPointForRepo: async () => ({
    baseBranch: 'origin/feature',
    pushTarget: undefined,
    branchNameOverride: undefined,
    compareBaseRef: 'origin/main'
  })
}))
vi.mock('@/lib/ensure-hooks-confirmed', () => ({
  ensureHooksConfirmed: mocks.ensureHooksConfirmed
}))
vi.mock('@/lib/launch-worktree-background-terminals', () => ({
  launchWorktreeBackgroundTerminals: mocks.launchWorktreeBackgroundTerminals
}))
vi.mock('@/lib/launch-agent-background-session', () => ({
  launchAgentBackgroundSession: mocks.launchAgentBackgroundSession
}))
vi.mock('@/i18n/i18n', () => ({
  translate: (_key: string, fallback: string) => fallback
}))
vi.mock('@/lib/resolve-workspace-default-agent', () => ({
  resolveWorkspaceDefaultAgent: async () => 'codex'
}))
vi.mock('./open-review-workspace-layout', () => ({
  openReviewWorkspaceLayout: mocks.openReviewWorkspaceLayout
}))

import { createReviewWorkspace } from './create-review-workspace'

const PR: ReviewSnapshotPullRequest = {
  repo: { owner: 'flowbasedk', repo: 'flowbase' },
  number: 3170,
  title: 'Add scale mode',
  url: 'https://github.com/flowbasedk/flowbase/pull/3170',
  author: 'colleague',
  isDraft: false,
  state: 'OPEN',
  headRefName: 'feature',
  baseRefName: 'main',
  headRefOid: 'abc123',
  requestedReviewers: [],
  latestReviews: [],
  checks: []
}

const SETUP = { runnerScriptPath: '/tmp/setup.sh', envVars: {} }

function config() {
  return { ...cloneDefaultWorkspaceStatusRuleConfig(), repoIds: ['repo-1'] }
}

describe('createReviewWorkspace', () => {
  beforeEach(() => {
    mocks.createWorktree.mockReset().mockResolvedValue({ worktree: { id: 'wt-1' }, setup: SETUP })
    mocks.ensureHooksConfirmed.mockReset()
    mocks.launchWorktreeBackgroundTerminals.mockReset().mockResolvedValue(undefined)
    mocks.launchAgentBackgroundSession.mockReset().mockResolvedValue(undefined)
    mocks.updateWorktreeMeta.mockReset().mockResolvedValue(undefined)
    mocks.resolveBase.mockReset()
    vi.stubGlobal('window', { api: { pendingReview: { resolveBase: mocks.resolveBase } } })
  })

  it('runs a trusted setup script in a Setup tab beside the review agent', async () => {
    mocks.ensureHooksConfirmed.mockResolvedValue('run')

    const result = await createReviewWorkspace(PR, config())

    expect(result).toEqual({ ok: true, worktreeId: 'wt-1' })
    expect(mocks.ensureHooksConfirmed).toHaveBeenCalledWith(expect.anything(), 'repo-1', 'setup')
    expect(mocks.createWorktree.mock.calls[0]?.[3]).toBe('run')
    expect(mocks.launchWorktreeBackgroundTerminals).toHaveBeenCalledWith({
      worktreeId: 'wt-1',
      setup: SETUP,
      defaultTabs: undefined
    })
    expect(mocks.launchAgentBackgroundSession).toHaveBeenCalledWith(
      expect.objectContaining({ agent: 'codex', worktreeId: 'wt-1' })
    )
  })

  describe('the reviewing view', () => {
    beforeEach(() => {
      mocks.ensureHooksConfirmed.mockResolvedValue('skip')
      mocks.createWorktree.mockResolvedValue({
        worktree: { id: 'wt-1', path: '/work/review-3170' }
      })
      mocks.launchAgentBackgroundSession.mockResolvedValue({
        tabId: 'agent-tab',
        paneKey: 'agent-tab:leaf-1'
      })
      mocks.setTabViewMode.mockReset()
      mocks.preferClaudeWebForTab.mockReset()
      mocks.hideClaudeWeb.mockReset()
    })

    function withView(view: ReviewAgentView) {
      const base = config()
      return { ...base, reviewInbox: { ...base.reviewInbox, view } }
    }

    it('opens the agent in Chat UI by default, out of the Claude web default', async () => {
      await createReviewWorkspace(PR, config())

      expect(mocks.setTabViewMode).toHaveBeenCalledWith('agent-tab', 'chat')
      expect(mocks.preferClaudeWebForTab).toHaveBeenCalledWith('agent-tab', false)
      expect(mocks.hideClaudeWeb).toHaveBeenCalledWith('agent-tab')
    })

    it('keeps it in the terminal, out of the Claude web default', async () => {
      await createReviewWorkspace(PR, withView('terminal'))

      expect(mocks.setTabViewMode).toHaveBeenCalledWith('agent-tab', 'terminal')
      expect(mocks.preferClaudeWebForTab).toHaveBeenCalledWith('agent-tab', false)
      expect(mocks.hideClaudeWeb).toHaveBeenCalledWith('agent-tab')
    })

    it('opens it in Claude web even when that is not the default', async () => {
      await createReviewWorkspace(PR, withView('claude-web'))

      expect(mocks.preferClaudeWebForTab).toHaveBeenCalledWith('agent-tab', true)
    })

    it('leaves it to the app default', async () => {
      await createReviewWorkspace(PR, withView('default'))

      expect(mocks.setTabViewMode).not.toHaveBeenCalled()
      expect(mocks.preferClaudeWebForTab).not.toHaveBeenCalled()
    })
  })

  it('lays the review out as the agent beside the first file of the PR', async () => {
    mocks.ensureHooksConfirmed.mockResolvedValue('skip')
    mocks.createWorktree.mockResolvedValue({
      worktree: { id: 'wt-1', path: '/work/review-3170', baseRef: 'origin/main' }
    })
    mocks.launchAgentBackgroundSession.mockResolvedValue({ tabId: 'agent-tab' })

    await createReviewWorkspace(PR, config())

    expect(mocks.openReviewWorkspaceLayout).toHaveBeenCalledWith({
      worktreeId: 'wt-1',
      worktreePath: '/work/review-3170',
      agentTabId: 'agent-tab',
      baseRef: 'origin/main',
      prUrl: 'https://github.com/flowbasedk/flowbase/pull/3170'
    })
  })

  it('skips setup the user has not trusted', async () => {
    mocks.ensureHooksConfirmed.mockResolvedValue('skip')
    mocks.createWorktree.mockResolvedValue({ worktree: { id: 'wt-1' } })

    await createReviewWorkspace(PR, config())

    expect(mocks.createWorktree.mock.calls[0]?.[3]).toBe('skip')
    expect(mocks.launchWorktreeBackgroundTerminals).not.toHaveBeenCalled()
    expect(mocks.launchAgentBackgroundSession).toHaveBeenCalled()
  })

  it('pins a rebased re-review to the interdiff base and tells the agent how to diff', async () => {
    mocks.ensureHooksConfirmed.mockResolvedValue('skip')
    mocks.createWorktree.mockResolvedValue({ worktree: { id: 'wt-1', path: '/work/review-3168' } })
    mocks.resolveBase.mockResolvedValue({
      kind: 'interdiff',
      baseRef: 'refs/orca/review-base/abc-123',
      conflicted: false
    })

    await createReviewWorkspace(PR, config(), '084e70825ee06cc0ef08c9b09f6378adf2179bfe')

    expect(mocks.resolveBase).toHaveBeenCalledWith({
      worktreePath: '/work/review-3168',
      reviewedCommit: '084e70825ee06cc0ef08c9b09f6378adf2179bfe',
      targetRef: 'refs/remotes/origin/main'
    })
    expect(mocks.updateWorktreeMeta).toHaveBeenCalledWith(
      'wt-1',
      { baseRef: 'refs/orca/review-base/abc-123' },
      undefined
    )
    const prompt = mocks.launchAgentBackgroundSession.mock.calls[0]?.[0]?.prompt
    expect(prompt).toContain('git diff refs/orca/review-base/abc-123 HEAD')
  })

  it('leaves a re-review alone when nothing was rebased', async () => {
    mocks.ensureHooksConfirmed.mockResolvedValue('skip')
    mocks.createWorktree.mockResolvedValue({ worktree: { id: 'wt-1', path: '/work/review-3168' } })
    mocks.resolveBase.mockResolvedValue({ kind: 'reviewed', baseRef: 'reviewed-sha' })

    await createReviewWorkspace(PR, config(), 'reviewed-sha')

    expect(mocks.updateWorktreeMeta).not.toHaveBeenCalled()
    expect(mocks.launchAgentBackgroundSession.mock.calls[0]?.[0]?.prompt).not.toContain('rebased')
  })
})
