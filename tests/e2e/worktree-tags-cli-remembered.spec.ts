import { test, expect } from './helpers/orca-app'
import { waitForSessionReady, waitForActiveWorktree } from './helpers/store'
import { RuntimeClient } from '../../src/cli/runtime-client'

test.describe('worktree tags from the CLI', () => {
  test('a CLI tag stays listed like one made in the app', async ({ orcaPage, electronApp }) => {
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
    const created = await client.call<{ worktree: { id: string } }>('worktree.create', {
      repo: `id:${repoId}`,
      name: `wt-cli-tag-${Date.now()}`,
      noParent: true,
      activate: false,
      tags: ['Handmade']
    })
    const worktreeId = created.result.worktree.id
    const storeTags = () => orcaPage.evaluate(() => window.__store?.getState().worktreeTags ?? [])
    const savedTags = () =>
      orcaPage.evaluate(async () => (await window.api.ui.get()).worktreeTags ?? [])

    await expect.poll(storeTags).toContain('Handmade')
    await expect.poll(savedTags).toContain('Handmade')

    await client.call('worktree.set', { worktree: `id:${worktreeId}`, tags: [] })
    await expect
      .poll(() =>
        orcaPage.evaluate(
          (id) =>
            Object.values(window.__store?.getState().worktreesByRepo ?? {})
              .flat()
              .find((worktree) => worktree.id === id)?.tags ?? [],
          worktreeId
        )
      )
      .toEqual([])

    await orcaPage.evaluate(() => {
      const state = window.__store?.getState()
      state?.setWorktreeTags([...(state.worktreeTags ?? []), 'made-in-app'])
    })
    await expect.poll(savedTags).toEqual(expect.arrayContaining(['Handmade', 'made-in-app']))
    expect(await storeTags()).toContain('Handmade')
  })
})
