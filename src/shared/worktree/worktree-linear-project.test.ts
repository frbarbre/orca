import { describe, expect, it } from 'vitest'
import {
  knownWorktreeLinearProjects,
  worktreeLinearProject,
  worktreeLinearProjectFromIssue,
  worktreeLinearProjectNeedsWrite
} from './worktree-linear-project'

const PDF = {
  issue: 'E-1',
  id: 'p-pdf',
  name: 'Editor: PDF + Print',
  icon: 'Page',
  color: '#eb5757'
}
const STAFF = { issue: 'E-2', id: 'p-staff', name: 'Staff Tooling', icon: ':church:' }

describe('worktreeLinearProject', () => {
  it("is the saved project while the worktree still links that project's issue", () => {
    expect(worktreeLinearProject({ linkedLinearIssue: 'E-1', linearProject: PDF })).toEqual(PDF)
  })

  it('ignores a project saved for an issue the worktree no longer links', () => {
    expect(worktreeLinearProject({ linkedLinearIssue: 'E-9', linearProject: PDF })).toBeNull()
    expect(worktreeLinearProject({ linkedLinearIssue: null, linearProject: PDF })).toBeNull()
  })
})

describe('knownWorktreeLinearProjects', () => {
  it('lists each project the worktrees belong to once, by name', () => {
    expect(
      knownWorktreeLinearProjects([
        { linkedLinearIssue: 'E-2', linearProject: STAFF },
        { linkedLinearIssue: 'E-1', linearProject: PDF },
        { linkedLinearIssue: 'E-3', linearProject: { ...PDF, issue: 'E-3' } },
        { linkedLinearIssue: null }
      ]).map((project) => project.id)
    ).toEqual(['p-pdf', 'p-staff'])
  })
})

describe('worktreeLinearProjectFromIssue', () => {
  it("keeps the issue's project with its icon and colour", () => {
    expect(
      worktreeLinearProjectFromIssue('E-1', {
        project: { id: 'p-pdf', name: 'Editor: PDF + Print', icon: 'Page', color: '#eb5757' }
      })
    ).toEqual(PDF)
  })

  it('is null for an issue outside any project', () => {
    expect(worktreeLinearProjectFromIssue('E-1', {})).toBeNull()
  })
})

describe('worktreeLinearProjectNeedsWrite', () => {
  it('writes only when the saved project differs', () => {
    expect(worktreeLinearProjectNeedsWrite(PDF, { ...PDF })).toBe(false)
    expect(worktreeLinearProjectNeedsWrite(undefined, PDF)).toBe(true)
    expect(worktreeLinearProjectNeedsWrite(PDF, { ...PDF, name: 'Renamed' })).toBe(true)
    expect(worktreeLinearProjectNeedsWrite(PDF, null)).toBe(true)
    expect(worktreeLinearProjectNeedsWrite(null, null)).toBe(false)
  })
})
