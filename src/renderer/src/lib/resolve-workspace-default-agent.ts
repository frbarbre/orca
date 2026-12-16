import { useAppStore } from '@/store'
import type { TuiAgent } from '../../../shared/tui-agent'
import { resolveDefaultAgentForWorktreeNewTab } from './agent-tab-shortcuts'

export async function resolveWorkspaceDefaultAgent(worktreeId: string): Promise<TuiAgent> {
  const agent = await resolveDefaultAgentForWorktreeNewTab(useAppStore.getState, worktreeId)
  if (!agent) {
    throw new Error('No agent is available to start. Choose a default agent in Settings › Agents.')
  }
  return agent
}
