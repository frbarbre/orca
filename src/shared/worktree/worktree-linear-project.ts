import type { LinearProjectSummary } from '../linear/project-types'

/** The linked Linear issue's project, saved with the issue it was read from. */
export type WorktreeLinearProject = {
  issue: string
  id: string
  name: string
  icon?: string
  color?: string
}

type WorktreeWithLinearProject = {
  linkedLinearIssue: string | null
  linearProject?: WorktreeLinearProject | null
}

const NAME_COLLATOR = new Intl.Collator(undefined, { sensitivity: 'base' })

export function worktreeLinearProject(
  worktree: WorktreeWithLinearProject
): WorktreeLinearProject | null {
  const project = worktree.linearProject
  return project && worktree.linkedLinearIssue && project.issue === worktree.linkedLinearIssue
    ? project
    : null
}

export function worktreeMatchesLinearProjectFilter(
  worktree: WorktreeWithLinearProject,
  projectFilter: readonly string[]
): boolean {
  if (projectFilter.length === 0) {
    return true
  }
  const project = worktreeLinearProject(worktree)
  return project !== null && projectFilter.includes(project.id)
}

export function knownWorktreeLinearProjects(
  worktrees: readonly WorktreeWithLinearProject[]
): WorktreeLinearProject[] {
  const byId = new Map<string, WorktreeLinearProject>()
  for (const worktree of worktrees) {
    const project = worktreeLinearProject(worktree)
    if (project && !byId.has(project.id)) {
      byId.set(project.id, project)
    }
  }
  return [...byId.values()].sort((a, b) => NAME_COLLATOR.compare(a.name, b.name))
}

export function worktreeLinearProjectFromIssue(
  issue: string,
  linearIssue: { project?: Pick<LinearProjectSummary, 'id' | 'name' | 'icon' | 'color'> }
): WorktreeLinearProject | null {
  const project = linearIssue.project
  if (!project) {
    return null
  }
  return {
    issue,
    id: project.id,
    name: project.name,
    ...(project.icon ? { icon: project.icon } : {}),
    ...(project.color ? { color: project.color } : {})
  }
}

export function worktreeLinearProjectNeedsWrite(
  saved: WorktreeLinearProject | null | undefined,
  next: WorktreeLinearProject | null
): boolean {
  if (!saved || !next) {
    return saved !== next
  }
  return (
    saved.issue !== next.issue ||
    saved.id !== next.id ||
    saved.name !== next.name ||
    saved.icon !== next.icon ||
    saved.color !== next.color
  )
}
