// @vitest-environment happy-dom

import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { claudeWebView } from '../terminal-pane/claude-web-view-state'

const LEAF = '11111111-1111-4111-8111-111111111111'

const tab = vi.hoisted(() => ({
  id: 'unified-1',
  entityId: 'term-1',
  contentType: 'terminal',
  viewMode: 'terminal' as 'terminal' | 'chat'
}))
const session = vi.hoisted(() => ({ agentType: 'claude' }))

vi.mock('../../store', () => ({
  useAppStore: {
    getState: () => ({
      activeWorktreeId: 'wt',
      activeGroupIdByWorktree: { wt: 'group-1' },
      groupsByWorktree: { wt: [{ id: 'group-1', activeTabId: tab.id }] },
      unifiedTabsByWorktree: { wt: [tab] },
      tabsByWorktree: { wt: [{ id: tab.entityId, title: 'claude' }] },
      terminalLayoutsByTabId: {
        [tab.entityId]: {
          root: { type: 'leaf', leafId: LEAF },
          activeLeafId: LEAF,
          expandedLeafId: null
        }
      },
      agentStatusByPaneKey: {
        [`${tab.entityId}:${LEAF}`]: {
          agentType: session.agentType,
          providerSession: { id: 'session-1' }
        }
      },
      sleepingAgentSessionsByPaneKey: {},
      paneForegroundAgentByPaneKey: {},
      settings: { experimentalNativeChat: true },
      toggleTabViewMode: () => {
        tab.viewMode = tab.viewMode === 'chat' ? 'terminal' : 'chat'
      }
    })
  }
}))
vi.mock('./native-chat-shortcut', () => ({
  isMacPlatform: () => true,
  matchesNativeChatToggleShortcut: () => true
}))
vi.mock('../../../../shared/native-chat-availability', () => ({ canToggleNativeChat: () => true }))
vi.mock('@/lib/native-chat-transcript-readability', () => ({
  isNativeChatTranscriptLocalReadable: () => true
}))
vi.mock('@/lib/connection-context', () => ({ getConnectionIdFromState: () => null }))

import { useNativeChatToggleShortcut } from './use-native-chat-toggle-shortcut'

function shownView(): string {
  return claudeWebView.leafIdFor(tab.entityId) ? 'claude-web' : tab.viewMode
}

function press(): string {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }))
  return shownView()
}

describe('agent view cycle shortcut', () => {
  afterEach(() => {
    cleanup()
    claudeWebView.hide(tab.entityId)
    tab.viewMode = 'terminal'
    session.agentType = 'claude'
  })

  it('cycles a Claude Code tab through terminal, Chat UI and Claude web', () => {
    renderHook(() => useNativeChatToggleShortcut('wt', true))

    expect([press(), press(), press(), press()]).toEqual(['chat', 'claude-web', 'terminal', 'chat'])
  })

  it('toggles between terminal and Chat UI for an agent without Claude web', () => {
    session.agentType = 'codex'
    renderHook(() => useNativeChatToggleShortcut('wt', true))

    expect([press(), press(), press()]).toEqual(['chat', 'terminal', 'chat'])
  })
})
