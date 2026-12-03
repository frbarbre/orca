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
    await newTag.press('Escape')
    await expect(orcaPage.getByTestId('worktree-tags-menu')).toBeHidden()
    await expect(orcaPage.getByRole('menuitem', { name: 'Tags' })).toBeHidden()

    await orcaPage.getByRole('button', { name: 'Workspace options', exact: true }).click()
    await orcaPage.getByRole('switch', { name: 'Show only workspaces tagged generated' }).click()
    await expect(row(generatedId)).toBeVisible()
    await expect(row(humanId)).toBeHidden()
    await expect(row(untaggedId)).toBeHidden()

    await orcaPage.getByRole('switch', { name: 'Show only workspaces tagged human' }).click()
    await expect(row(generatedId)).toBeVisible()
    await expect(row(humanId)).toBeVisible()
    await expect(row(untaggedId)).toBeHidden()
  })
})
