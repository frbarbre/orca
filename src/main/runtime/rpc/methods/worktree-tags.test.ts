import '../unused-default-rpc-methods.test-fixture'
import { describe, expect, it, vi } from 'vitest'
import { RpcDispatcher } from '../dispatcher'
import type { RpcRequest } from '../core'
import type { OrcaRuntimeService } from '../../orca-runtime'
import { WORKTREE_METHODS } from './worktree'

const repo = {
  id: 'repo-1',
  path: '/workspace/repo',
  displayName: 'repo',
  badgeColor: '#000',
  addedAt: 1,
  kind: 'git' as const
}

function makeRequest(method: string, params?: unknown): RpcRequest {
  return { id: 'req-1', authToken: 'tok', method, params }
}

const passthroughDedupe = <T>(_repo: string, _id: string | undefined, run: () => Promise<T>) =>
  run()

describe('worktree tags over RPC', () => {
  it('tags a worktree right after worktree.create makes it', async () => {
    const runtime = {
      getRuntimeId: () => 'test-runtime',
      dedupeWorktreeCreate: passthroughDedupe,
      showRepo: vi.fn().mockResolvedValue(repo),
      createManagedWorktree: vi.fn().mockResolvedValue({ worktree: { id: 'wt-new' } }),
      updateManagedWorktreeMeta: vi.fn().mockResolvedValue({ id: 'wt-new' })
    } as unknown as OrcaRuntimeService
    const dispatcher = new RpcDispatcher({ runtime, methods: WORKTREE_METHODS })

    const response = await dispatcher.dispatch(
      makeRequest('worktree.create', {
        repo: 'repo-1',
        name: 'feature',
        tags: [' generated ', 'Generated', 'human']
      })
    )

    expect(response).toMatchObject({
      ok: true,
      result: { worktree: { id: 'wt-new', tags: ['generated', 'human'] } }
    })
    expect(runtime.updateManagedWorktreeMeta).toHaveBeenCalledExactlyOnceWith('id:wt-new', {
      tags: ['generated', 'human']
    })
  })

  it('leaves untagged creates alone', async () => {
    const runtime = {
      getRuntimeId: () => 'test-runtime',
      dedupeWorktreeCreate: passthroughDedupe,
      showRepo: vi.fn().mockResolvedValue(repo),
      createManagedWorktree: vi.fn().mockResolvedValue({ worktree: { id: 'wt-new' } }),
      updateManagedWorktreeMeta: vi.fn()
    } as unknown as OrcaRuntimeService
    const dispatcher = new RpcDispatcher({ runtime, methods: WORKTREE_METHODS })

    await dispatcher.dispatch(makeRequest('worktree.create', { repo: 'repo-1', name: 'feature' }))

    expect(runtime.updateManagedWorktreeMeta).not.toHaveBeenCalled()
  })

  it('replaces a worktree’s tags through worktree.set, and clears them with an empty list', async () => {
    const runtime = {
      getRuntimeId: () => 'test-runtime',
      dedupeWorktreeCreate: passthroughDedupe,
      updateManagedWorktreeMeta: vi.fn().mockResolvedValue({ id: 'wt-1' })
    } as unknown as OrcaRuntimeService
    const dispatcher = new RpcDispatcher({ runtime, methods: WORKTREE_METHODS })

    await dispatcher.dispatch(
      makeRequest('worktree.set', { worktree: 'id:wt-1', tags: ['human', ' HUMAN'] })
    )
    await dispatcher.dispatch(makeRequest('worktree.set', { worktree: 'id:wt-1', tags: [] }))

    expect(runtime.updateManagedWorktreeMeta).toHaveBeenNthCalledWith(
      1,
      'id:wt-1',
      expect.objectContaining({ tags: ['human'] })
    )
    expect(runtime.updateManagedWorktreeMeta).toHaveBeenNthCalledWith(
      2,
      'id:wt-1',
      expect.objectContaining({ tags: [] })
    )
  })
})
