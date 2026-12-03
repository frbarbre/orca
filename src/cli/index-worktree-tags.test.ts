import { describe, expect, it, vi } from 'vitest'

const {
  callMock,
  runtimeClientConstructorMock,
  serveOrcaAppMock,
  getDefaultUserDataPathMock,
  addEnvironmentFromPairingCodeMock,
  listEnvironmentsMock,
  spawnMock
} = vi.hoisted(() => ({
  callMock: vi.fn(),
  runtimeClientConstructorMock: vi.fn(),
  serveOrcaAppMock: vi.fn(),
  getDefaultUserDataPathMock: vi.fn(() => '/tmp/orca-user-data'),
  addEnvironmentFromPairingCodeMock: vi.fn(),
  listEnvironmentsMock: vi.fn(),
  spawnMock: vi.fn()
}))

vi.mock('./runtime-client', async () => {
  const { createRuntimeClientModuleMock } = await import('./index-test-harness.js')
  return createRuntimeClientModuleMock({
    callMock,
    runtimeClientConstructorMock,
    serveOrcaAppMock,
    getDefaultUserDataPathMock
  })
})

vi.mock('./runtime/environments', () => ({
  addEnvironmentFromPairingCode: addEnvironmentFromPairingCodeMock,
  listEnvironments: listEnvironmentsMock,
  removeEnvironment: vi.fn(),
  resolveEnvironment: vi.fn()
}))

vi.mock('child_process', async () => {
  const { createChildProcessModuleMock } = await import('./index-test-harness.js')
  return createChildProcessModuleMock(spawnMock)
})

import { main } from './index'
import { buildWorktree, okFixture, queueFixtures, worktreeListFixture } from './test-fixtures'
import { useWorktreeAwarenessEnvironment } from './index-test-harness'

describe('orca cli worktree tags', () => {
  useWorktreeAwarenessEnvironment({
    callMock,
    serveOrcaAppMock,
    getDefaultUserDataPathMock,
    addEnvironmentFromPairingCodeMock,
    listEnvironmentsMock,
    spawnMock
  })

  it('sends repeated --tag values with worktree.create', async () => {
    queueFixtures(
      callMock,
      worktreeListFixture([buildWorktree('/tmp/repo', 'main', 'abc', 'repo-1')]),
      okFixture('req_create', {
        worktree: buildWorktree('/tmp/repo/feature', 'feature', 'abc', 'repo-1')
      })
    )
    vi.spyOn(console, 'log').mockImplementation(() => {})

    await main(
      [
        'worktree',
        'create',
        '--repo',
        'id:repo-1',
        '--name',
        'feature',
        '--tag',
        'generated',
        '--tag',
        'review',
        '--json'
      ],
      '/tmp/repo'
    )

    expect(callMock).toHaveBeenNthCalledWith(
      2,
      'worktree.create',
      expect.objectContaining({ name: 'feature', tags: ['generated', 'review'] })
    )
  })

  it('replaces tags with --tag and clears them with --clear-tags on worktree set', async () => {
    queueFixtures(
      callMock,
      okFixture('req_set', { worktree: buildWorktree('/tmp/repo/a', 'a', 'abc', 'repo-1') }),
      okFixture('req_clear', { worktree: buildWorktree('/tmp/repo/a', 'a', 'abc', 'repo-1') })
    )
    vi.spyOn(console, 'log').mockImplementation(() => {})

    await main(
      ['worktree', 'set', '--worktree', 'id:repo-1::/tmp/repo/a', '--tag', 'human', '--json'],
      '/tmp/repo'
    )
    await main(
      ['worktree', 'set', '--worktree', 'id:repo-1::/tmp/repo/a', '--clear-tags', '--json'],
      '/tmp/repo'
    )

    expect(callMock).toHaveBeenNthCalledWith(
      1,
      'worktree.set',
      expect.objectContaining({ tags: ['human'] })
    )
    expect(callMock).toHaveBeenNthCalledWith(
      2,
      'worktree.set',
      expect.objectContaining({ tags: [] })
    )
  })

  it('leaves tags untouched when worktree set gets no tag flag', async () => {
    queueFixtures(
      callMock,
      okFixture('req_set', { worktree: buildWorktree('/tmp/repo/a', 'a', 'abc', 'repo-1') })
    )
    vi.spyOn(console, 'log').mockImplementation(() => {})

    await main(
      ['worktree', 'set', '--worktree', 'id:repo-1::/tmp/repo/a', '--comment', 'x', '--json'],
      '/tmp/repo'
    )

    expect(callMock.mock.calls[0]?.[1]).not.toHaveProperty('tags')
  })
})
