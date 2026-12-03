import type { OrcaRuntimeService } from '../../orca-runtime'
import { normalizeWorktreeTags } from '../../../../shared/worktree/worktree-tags'

/** Fork: tags written over RPC join the created-tag list, like ones made in the Tags menu. */
export function rememberWorktreeTags(
  runtime: Pick<OrcaRuntimeService, 'getUIState' | 'updateUIState'>,
  tags: readonly string[] | undefined
): void {
  if (!tags?.length) {
    return
  }
  const known = normalizeWorktreeTags(runtime.getUIState().worktreeTags)
  const merged = normalizeWorktreeTags([...known, ...tags])
  if (merged.length !== known.length) {
    runtime.updateUIState({ worktreeTags: merged })
  }
}

export async function applyCreatedWorktreeTags<T extends { worktree: { id: string } }>(
  runtime: Pick<OrcaRuntimeService, 'updateManagedWorktreeMeta' | 'getUIState' | 'updateUIState'>,
  result: T,
  tags: string[] | undefined
): Promise<T> {
  if (!tags?.length) {
    return result
  }
  await runtime.updateManagedWorktreeMeta(`id:${result.worktree.id}`, { tags })
  rememberWorktreeTags(runtime, tags)
  return { ...result, worktree: { ...result.worktree, tags } }
}
