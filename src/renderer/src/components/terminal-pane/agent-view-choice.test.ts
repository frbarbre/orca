import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyAgentViewChoice, nextAgentView } from './agent-view-choice'
import { claudeWebView } from './claude-web-view-state'

const LEAF = '11111111-1111-4111-8111-111111111111'

afterEach(() => {
  claudeWebView.hide('tab-1')
})

describe('applyAgentViewChoice', () => {
  it('choosing Chat UI over the web view removes the web view and turns chat on', () => {
    claudeWebView.show('tab-1', LEAF)
    const onToggleChat = vi.fn()

    applyAgentViewChoice({
      next: 'chat',
      tabId: 'tab-1',
      claudeLeafId: LEAF,
      isChat: false,
      onToggleChat
    })

    expect(claudeWebView.leafIdFor('tab-1')).toBeNull()
    expect(onToggleChat).toHaveBeenCalledOnce()
  })

  it('choosing Chat UI when chat is already under the web view only removes the web view', () => {
    claudeWebView.show('tab-1', LEAF)
    const onToggleChat = vi.fn()

    applyAgentViewChoice({
      next: 'chat',
      tabId: 'tab-1',
      claudeLeafId: LEAF,
      isChat: true,
      onToggleChat
    })

    expect(claudeWebView.leafIdFor('tab-1')).toBeNull()
    expect(onToggleChat).not.toHaveBeenCalled()
  })

  it('choosing Terminal removes the web view and turns chat off', () => {
    claudeWebView.show('tab-1', LEAF)
    const onToggleChat = vi.fn()

    applyAgentViewChoice({
      next: 'terminal',
      tabId: 'tab-1',
      claudeLeafId: LEAF,
      isChat: true,
      onToggleChat
    })

    expect(claudeWebView.leafIdFor('tab-1')).toBeNull()
    expect(onToggleChat).toHaveBeenCalledOnce()
  })

  it('choosing Claude web shows the Claude pane', () => {
    applyAgentViewChoice({ next: 'claude-web', tabId: 'tab-1', claudeLeafId: LEAF, isChat: false })
    expect(claudeWebView.leafIdFor('tab-1')).toBe(LEAF)
  })
})

describe('nextAgentView', () => {
  const all = { chat: true, claudeWeb: true }

  it('cycles terminal, Chat UI, Claude web and back to terminal', () => {
    expect(nextAgentView('terminal', all)).toBe('chat')
    expect(nextAgentView('chat', all)).toBe('claude-web')
    expect(nextAgentView('claude-web', all)).toBe('terminal')
  })

  it('skips the views the tab cannot show', () => {
    expect(nextAgentView('terminal', { chat: false, claudeWeb: true })).toBe('claude-web')
    expect(nextAgentView('claude-web', { chat: false, claudeWeb: true })).toBe('terminal')
    expect(nextAgentView('terminal', { chat: true, claudeWeb: false })).toBe('chat')
    expect(nextAgentView('chat', { chat: true, claudeWeb: false })).toBe('terminal')
  })

  it('has nowhere to go when only the terminal is available', () => {
    expect(nextAgentView('terminal', { chat: false, claudeWeb: false })).toBeNull()
  })
})
