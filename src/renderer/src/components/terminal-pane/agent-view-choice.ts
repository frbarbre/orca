import { claudeWebView } from './claude-web-view-state'

export type AgentView = 'terminal' | 'chat' | 'claude-web'

const AGENT_VIEW_CYCLE: readonly AgentView[] = ['terminal', 'chat', 'claude-web']

export function nextAgentView(
  current: AgentView,
  available: { chat: boolean; claudeWeb: boolean }
): AgentView | null {
  const shown = AGENT_VIEW_CYCLE.filter(
    (view) =>
      view === current ||
      view === 'terminal' ||
      (view === 'chat' ? available.chat : view === 'claude-web' && available.claudeWeb)
  )
  const next = shown[(shown.indexOf(current) + 1) % shown.length]
  return next === current ? null : next
}

// Why clear the web view first: it covers both other views, so leaving it up would switch only
// the layer underneath it and show nothing.
export function applyAgentViewChoice({
  next,
  tabId,
  claudeLeafId,
  isChat,
  onToggleChat
}: {
  next: AgentView
  tabId: string
  claudeLeafId: string | null
  isChat: boolean
  onToggleChat?: () => void
}): void {
  if (next === 'claude-web') {
    if (claudeLeafId) {
      claudeWebView.show(tabId, claudeLeafId, { focusPrompt: true })
    }
    return
  }
  claudeWebView.hide(tabId)
  if ((next === 'chat') !== isChat) {
    onToggleChat?.()
  }
}
