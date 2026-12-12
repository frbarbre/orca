import React from 'react'
import { LinearProjectIcon } from '../linear-project-icon'
import type { LinearProjectSummary } from '../../../../shared/linear/project-types'
import { TruncatedSidebarLabel } from './truncated-sidebar-label'

export function WorktreeCardLinearProject({
  enabled,
  project,
  tooltipEnabled
}: {
  enabled: boolean
  project: LinearProjectSummary | undefined
  tooltipEnabled: boolean
}): React.JSX.Element | null {
  const name = enabled ? project?.name.trim() : undefined
  if (!project || !name) {
    return null
  }
  return (
    <div className="flex min-w-0 items-center gap-1.5" data-worktree-card-linear-project="">
      <LinearProjectIcon
        project={project}
        className="inline-flex size-3 shrink-0 items-center justify-center text-muted-foreground"
      />
      <TruncatedSidebarLabel
        text={name}
        className="text-[11px] text-muted-foreground leading-tight"
        tooltipEnabled={tooltipEnabled}
      />
    </div>
  )
}
