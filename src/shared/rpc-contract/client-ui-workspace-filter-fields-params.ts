import { z } from 'zod'

export const ClientUiWorkspaceFilterFields = {
  hideDefaultBranchWorkspace: z.boolean().optional(),
  hideAutomationGeneratedWorkspaces: z.boolean().optional(),
  hideCliCreatedWorkspaces: z.boolean().optional(),
  hideDetachedHeadWorkspaces: z.boolean().optional(),
  hideTemporaryCheckoutWorkspaces: z.boolean().optional(),
  worktreeTags: z.array(z.string()).optional(),
  worktreeTagFilter: z.array(z.string()).optional(),
  worktreeLinearProjectFilter: z.array(z.string()).optional(),
  alwaysShowPrimaryWorktree: z.boolean().optional(),
  worktreeTagColors: z.record(z.string(), z.string()).optional(),
  hideWorkspacesFromOtherDevices: z.boolean().optional(),
  alwaysShowDefaultBranchWorkspace: z.boolean().optional(),
  filterRepoIds: z.array(z.string()).optional()
}
