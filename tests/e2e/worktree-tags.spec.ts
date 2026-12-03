import { test, expect } from './helpers/orca-app'
import { waitForSessionReady, waitForActiveWorktree } from './helpers/store'
import { RuntimeClient } from '../../src/cli/runtime-client'

test.describe('worktree tags', () => {
  test('tag worktrees from create and the context menu, then show only chosen tags', async ({
    orcaPage,
    electronApp
  }) => {
    await waitForSessionReady(orcaPage)
    await waitForActiveWorktree(orcaPage)

    const repoId = await orcaPage.evaluate(() => {
      const repo = (window.__store?.getState().repos ?? []).find(
        (candidate) => (candidate.executionHostId ?? 'local') === 'local' && !candidate.connectionId
      )
      if (!repo) {
        throw new Error('expected a seeded local-host repo')
      }
      return repo.id
    })
    const userDataDir = await electronApp.evaluate(({ app }) => app.getPath('userData'))
    const client = new RuntimeClient(userDataDir, 30_000, null, null)
    const create = async (name: string, tags?: string[]): Promise<string> => {
      const response = await client.call<{ worktree: { id: string } }>('worktree.create', {
        repo: `id:${repoId}`,
        name,
        noParent: true,
        activate: false,
        ...(tags ? { tags } : {})
      })
      return response.result.worktree.id
    }
    const tagsOf = (worktreeId: string) =>
      orcaPage.evaluate((id) => {
        const state = window.__store?.getState()
        const all = Object.values(state?.worktreesByRepo ?? {}).flat()
        return all.find((worktree) => worktree.id === id)?.tags ?? []
      }, worktreeId)
    const row = (worktreeId: string) =>
      orcaPage.locator(`[data-worktree-id=${JSON.stringify(worktreeId)}]`).first()

    const suffix = Date.now()
    const generatedId = await create(`wt-generated-${suffix}`, ['generated'])
    const humanId = await create(`wt-human-${suffix}`)
    const untaggedId = await create(`wt-untagged-${suffix}`)
    await expect(row(humanId)).toBeVisible({ timeout: 15_000 })
    await expect.poll(() => tagsOf(generatedId)).toEqual(['generated'])

    await row(humanId).click({ button: 'right' })
    await orcaPage.getByRole('menuitem', { name: 'Tags' }).click()
    const newTag = orcaPage.getByRole('textbox', { name: 'New tag…' })
    await newTag.fill('human')
    await newTag.press('Enter')
    await expect.poll(() => tagsOf(humanId)).toEqual(['human'])
    const tagsMenu = orcaPage.getByTestId('worktree-tags-menu')
    const generatedItem = tagsMenu.getByRole('menuitemcheckbox', { name: 'generated' })
    await expect(tagsMenu.getByRole('menuitemcheckbox', { name: 'human' })).toBeChecked()
    await generatedItem.click()
    await expect.poll(() => tagsOf(humanId)).toEqual(['human', 'generated'])
    await expect(generatedItem, 'the checkmark follows the click without reopening').toBeChecked()
    await generatedItem.click()
    await expect.poll(() => tagsOf(humanId)).toEqual(['human'])
    await expect(generatedItem).not.toBeChecked()
    await newTag.press('Escape')
    await expect(orcaPage.getByTestId('worktree-tags-menu')).toBeHidden()
    await expect(orcaPage.getByRole('menuitem', { name: 'Tags' })).toBeHidden()

    await orcaPage.evaluate(() => {
      const state = window.__store?.getState()
      const current = state?.worktreeCardProperties ?? []
      if (!current.includes('tags')) {
        state?.setWorktreeCardProperties([...current, 'tags'])
      }
    })
    await expect(row(humanId).locator('[data-worktree-card-tag="human"]')).toBeVisible()
    await expect(row(untaggedId).locator('[data-worktree-card-tag]')).toHaveCount(0)

    await orcaPage.getByRole('button', { name: 'Workspace options', exact: true }).click()
    await orcaPage.getByRole('menuitem', { name: 'Show only tags' }).click()
    const filterMenu = orcaPage.getByTestId('worktree-tag-filter-menu')
    const generatedFilter = filterMenu.getByRole('menuitemcheckbox', { name: 'generated' })
    await generatedFilter.click()
    await expect(generatedFilter).toBeChecked()
    await expect(row(generatedId)).toBeVisible()
    await expect(row(humanId)).toBeHidden()
    await expect(row(untaggedId)).toBeHidden()

    await filterMenu.getByRole('menuitemcheckbox', { name: 'human' }).click()
    await expect(generatedFilter, 'the submenu stays open across picks').toBeChecked()
    await expect(row(generatedId)).toBeVisible()
    await expect(row(humanId)).toBeVisible()
    await expect(row(untaggedId)).toBeHidden()
  })

  test('manage tags from Settings: open it from the Tags submenu, recolour, rename and delete', async ({
    orcaPage,
    electronApp
  }) => {
    await waitForSessionReady(orcaPage)
    await waitForActiveWorktree(orcaPage)

    const repoId = await orcaPage.evaluate(() => {
      const repo = (window.__store?.getState().repos ?? []).find(
        (candidate) => (candidate.executionHostId ?? 'local') === 'local' && !candidate.connectionId
      )
      if (!repo) {
        throw new Error('expected a seeded local-host repo')
      }
      return repo.id
    })
    const userDataDir = await electronApp.evaluate(({ app }) => app.getPath('userData'))
    const client = new RuntimeClient(userDataDir, 30_000, null, null)
    const response = await client.call<{ worktree: { id: string } }>('worktree.create', {
      repo: `id:${repoId}`,
      name: `wt-managed-${Date.now()}`,
      noParent: true,
      activate: false,
      tags: ['bug', 'perf']
    })
    const worktreeId = response.result.worktree.id
    const tagsOf = () =>
      orcaPage.evaluate((id) => {
        const state = window.__store?.getState()
        const all = Object.values(state?.worktreesByRepo ?? {}).flat()
        return all.find((worktree) => worktree.id === id)?.tags ?? []
      }, worktreeId)
    const row = orcaPage.locator(`[data-worktree-id=${JSON.stringify(worktreeId)}]`).first()
    await expect(row).toBeVisible({ timeout: 15_000 })
    await expect.poll(tagsOf).toEqual(['bug', 'perf'])

    await row.click({ button: 'right' })
    await orcaPage.getByRole('menuitem', { name: 'Tags' }).click()
    await orcaPage
      .getByTestId('worktree-tags-menu')
      .getByRole('menuitem', { name: 'Manage tags…' })
      .click()
    await expect
      .poll(() => orcaPage.evaluate(() => window.__store?.getState().activeView))
      .toBe('settings')
    const pane = orcaPage.getByTestId('worktree-tag-settings')
    await expect(pane).toBeVisible()

    const bugRow = pane.locator('[data-worktree-tag-row="bug"]')
    await bugRow.getByRole('button', { name: 'Colour for bug' }).click()
    await orcaPage.getByRole('menuitemradio', { name: 'Blue' }).click()
    await expect
      .poll(() => orcaPage.evaluate(() => window.__store?.getState().worktreeTagColors))
      .toEqual({ bug: '#3b82f6' })

    const name = bugRow.getByRole('textbox', { name: 'Rename bug' })
    await name.fill('defect')
    await name.press('Enter')
    await expect.poll(tagsOf).toEqual(['defect', 'perf'])
    await expect
      .poll(() => orcaPage.evaluate(() => window.__store?.getState().worktreeTagColors))
      .toEqual({ defect: '#3b82f6' })

    await pane
      .locator('[data-worktree-tag-row="perf"]')
      .getByRole('button', { name: 'Delete perf' })
      .click()
    await expect.poll(tagsOf).toEqual(['defect'])
    await expect(pane.locator('[data-worktree-tag-row="perf"]')).toHaveCount(0)
  })
})
