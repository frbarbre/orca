import { useMemo } from 'react'
import { FolderKanban, House } from 'lucide-react'
import {
  DropdownMenuCheckboxItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from '@/components/ui/dropdown-menu'
import { useAppStore } from '@/store'
import { getIndexedAllWorktrees } from '@/store/worktree-repo-index'
import { selectWorktreesByRepo } from '@/store/workspace-record-selectors'
import { translate } from '@/i18n/i18n'
import { knownWorktreeLinearProjects } from '../../../../shared/worktree/worktree-linear-project'
import { LinearProjectIcon } from '../linear-project-icon'
import { FilterToggleRow } from './FilterToggleRow'
import { toggleLinearProject } from './worktree-linear-project-filter-actions'

/** Fork: "Show only Linear projects", listing the projects the worktrees' linked issues belong to. */
export function WorktreeLinearProjectFilterRows(): React.JSX.Element | null {
  const worktreesByRepo = useAppStore((s) => selectWorktreesByRepo(s))
  const projects = useMemo(
    () => knownWorktreeLinearProjects(getIndexedAllWorktrees(worktreesByRepo)),
    [worktreesByRepo]
  )
  const projectFilter = useAppStore((s) => s.worktreeLinearProjectFilter)
  const setProjectFilter = useAppStore((s) => s.setWorktreeLinearProjectFilter)
  if (projects.length === 0 && projectFilter.length === 0) {
    return null
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className="text-[12px] font-medium">
        <FolderKanban className="size-3.5 text-muted-foreground" />
        <span className="flex flex-1 items-center justify-between gap-3">
          {translate(
            'auto.components.sidebar.WorktreeLinearProjects.showOnlyProjects',
            'Show only Linear projects'
          )}
          {projectFilter.length > 0 ? (
            <span className="text-muted-foreground">{projectFilter.length}</span>
          ) : null}
        </span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-60" data-testid="worktree-linear-project-filter-menu">
        {projects.map((project) => (
          <DropdownMenuCheckboxItem
            key={project.id}
            checked={projectFilter.includes(project.id)}
            onCheckedChange={() => setProjectFilter(toggleLinearProject(projectFilter, project.id))}
            onSelect={(event) => event.preventDefault()}
          >
            <LinearProjectIcon
              project={project}
              className="inline-flex size-3.5 shrink-0 items-center justify-center text-muted-foreground"
            />
            <span className="min-w-0 truncate">{project.name}</span>
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

/** Fork: keeps each project's primary worktree on screen whatever the other filters hide. */
export function PrimaryWorktreeFilterRow(): React.JSX.Element {
  const alwaysShowPrimaryWorktree = useAppStore((s) => s.alwaysShowPrimaryWorktree)
  const setAlwaysShowPrimaryWorktree = useAppStore((s) => s.setAlwaysShowPrimaryWorktree)
  return (
    <FilterToggleRow
      icon={<House className="size-3.5" />}
      label={translate(
        'auto.components.sidebar.SidebarWorkspaceFilterSection.alwaysShowPrimaryWorktree',
        'Always show primary worktree'
      )}
      checked={alwaysShowPrimaryWorktree}
      onChange={setAlwaysShowPrimaryWorktree}
    />
  )
}
