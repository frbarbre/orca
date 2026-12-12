import { test, expect } from './helpers/orca-app'
import { waitForSessionReady, waitForActiveWorktree } from './helpers/store'
import { RuntimeClient } from '../../src/cli/runtime-client'

test.describe('worktree Linear project filter', () => {
  test('show only chosen Linear projects, keeping the primary worktree when asked', async ({
    orcaPage,
    electronApp
  }) => {
    await waitForSessionReady(orcaPage)
    await waitForActiveWorktree(orcaPage)

    const { repoId, mainId } = await orcaPage.evaluate(() => {
      const state = window.__store?.getState()
      const repo = (state?.repos ?? []).find(
        (candidate) => (candidate.executionHostId ?? 'local') === 'local' && !candidate.connectionId
      )
      if (!repo) {
        throw new Error('expected a seeded local-host repo')
      }
      const main = (state?.worktreesByRepo[repo.id] ?? []).find((w) => w.isMainWorktree)
      if (!main) {
        throw new Error('expected the seeded repo to have its primary worktree')
      }
      return { repoId: repo.id, mainId: main.id }
    })
    const userDataDir = await electronApp.evaluate(({ app }) => app.getPath('userData'))
    const client = new RuntimeClient(userDataDir, 30_000, null, null)
    const create = async (name: string): Promise<string> => {
      const response = await client.call<{ worktree: { id: string } }>('worktree.create', {
        repo: `id:${repoId}`,
        name,
        noParent: true,
        activate: false
      })
      return response.result.worktree.id
    }
    const setProject = (worktreeId: string, issue: string, project: Record<string, string>) =>
      orcaPage.evaluate(
        async ({ id, issue, project }) => {
          await window.__store?.getState().updateWorktreeMeta(id, {
            linkedLinearIssue: issue,
            linearProject: { issue, ...project } as never
          })
        },
        { id: worktreeId, issue, project }
      )
    const row = (worktreeId: string) =>
      orcaPage.locator(
        `[data-worktree-sidebar] [role="option"][data-worktree-id=${JSON.stringify(worktreeId)}]`
      )

    const suffix = Date.now()
    const pdfId = await create(`wt-pdf-${suffix}`)
    const staffId = await create(`wt-staff-${suffix}`)
    const looseId = await create(`wt-loose-${suffix}`)
    await expect(row(looseId)).toBeVisible({ timeout: 15_000 })
    await setProject(pdfId, 'E-901', { id: 'p-pdf', name: 'Editor: PDF + Print', icon: 'Page' })
    await setProject(staffId, 'E-902', { id: 'p-staff', name: 'Staff Tooling', icon: ':church:' })
    await expect
      .poll(() =>
        orcaPage.evaluate(
          (ids) => {
            const all = Object.values(window.__store?.getState().worktreesByRepo ?? {}).flat()
            return ids.map((id) => all.find((w) => w.id === id)?.linearProject?.id ?? null)
          },
          [pdfId, staffId]
        )
      )
      .toEqual(['p-pdf', 'p-staff'])

    await orcaPage.getByRole('button', { name: 'Workspace options', exact: true }).click()
    await orcaPage.getByRole('menuitem', { name: 'Show only Linear projects' }).click()
    const filterMenu = orcaPage.getByTestId('worktree-linear-project-filter-menu')
    await expect(filterMenu.getByRole('menuitemcheckbox')).toHaveText([
      'Editor: PDF + Print',
      '⛪Staff Tooling'
    ])
    const pdfFilter = filterMenu.getByRole('menuitemcheckbox', { name: 'Editor: PDF + Print' })
    await pdfFilter.click()
    await expect(pdfFilter).toBeChecked()
    await expect(row(pdfId)).toBeVisible()
    await expect(row(staffId)).toBeHidden()
    await expect(row(looseId)).toBeHidden()
    await expect(row(mainId)).toBeHidden()

    await orcaPage.keyboard.press('Escape')
    await expect(filterMenu).toBeHidden()
    await orcaPage.getByRole('button', { name: /^Workspace options/ }).click()
    await orcaPage.getByRole('switch', { name: 'Always show primary worktree' }).click()
    await expect(row(mainId)).toBeVisible()
    await expect(row(pdfId)).toBeVisible()
    await expect(row(staffId)).toBeHidden()
    await expect
      .poll(() =>
        orcaPage.evaluate(() => {
          const state = window.__store?.getState()
          return [state?.worktreeLinearProjectFilter, state?.alwaysShowPrimaryWorktree]
        })
      )
      .toEqual([['p-pdf'], true])
  })
})
