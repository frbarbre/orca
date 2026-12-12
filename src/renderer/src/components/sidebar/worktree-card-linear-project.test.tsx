// @vitest-environment happy-dom

import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { LinearProjectSummary } from '../../../../shared/linear/project-types'
import { WorktreeCardLinearProject } from './worktree-card-linear-project'

function renderProject(enabled: boolean, project: LinearProjectSummary | undefined) {
  return render(
    <TooltipProvider>
      <WorktreeCardLinearProject enabled={enabled} project={project} tooltipEnabled={false} />
    </TooltipProvider>
  )
}

function iconOf(container: HTMLElement): HTMLElement | null {
  return container.querySelector('[data-worktree-card-linear-project-icon]')
}

describe('WorktreeCardLinearProject', () => {
  afterEach(cleanup)

  it("shows the project's name with its emoji icon", () => {
    const { container } = renderProject(true, {
      id: 'p1',
      name: 'Staff Tooling',
      color: '#95a2b3',
      icon: ':church:'
    })
    expect(screen.getByText('Staff Tooling')).toBeInTheDocument()
    expect(iconOf(container)).toHaveTextContent('⛪')
  })

  it("draws a named Linear icon as a glyph in the project's color", () => {
    const { container } = renderProject(true, {
      id: 'p1',
      name: 'Editor: PDF + Print',
      color: '#eb5757',
      icon: 'Page'
    })
    const icon = iconOf(container)
    expect(icon?.querySelector('svg')).not.toBeNull()
    expect(icon).toHaveStyle({ color: '#eb5757' })
    expect(icon).toHaveAttribute('data-worktree-card-linear-project-icon', 'Page')
  })

  it('falls back to the default project glyph when the project has no or an unknown icon', () => {
    const none = renderProject(true, { id: 'p1', name: 'MTR', color: '#f2994a' })
    expect(iconOf(none.container)?.querySelector('svg')).not.toBeNull()
    expect(iconOf(none.container)).toHaveAttribute(
      'data-worktree-card-linear-project-icon',
      'default'
    )
    cleanup()
    const unknown = renderProject(true, { id: 'p1', name: 'MTR', icon: ':not_an_emoji_code:' })
    expect(iconOf(unknown.container)).toHaveAttribute(
      'data-worktree-card-linear-project-icon',
      'default'
    )
  })

  it('renders nothing when the option is off or the issue has no project', () => {
    const off = renderProject(false, { id: 'p1', name: 'Staff Tooling' })
    expect(off.container.querySelector('[data-worktree-card-linear-project]')).toBeNull()
    cleanup()
    const none = renderProject(true, undefined)
    expect(none.container.querySelector('[data-worktree-card-linear-project]')).toBeNull()
  })
})
