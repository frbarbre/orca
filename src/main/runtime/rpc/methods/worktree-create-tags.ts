import type { OrcaRuntimeService } from '../../orca-runtime'

export async function applyCreatedWorktreeTags<T extends { worktree: { id: string } }>(
  runtime: Pick<OrcaRuntimeService, 'updateManagedWorktreeMeta'>,
  result: T,
  tags: string[] | undefined
): Promise<T> {
  if (!tags?.length) {
    return result
  }
  await runtime.updateManagedWorktreeMeta(`id:${result.worktree.id}`, { tags })
  return { ...result, worktree: { ...result.worktree, tags } }
}
