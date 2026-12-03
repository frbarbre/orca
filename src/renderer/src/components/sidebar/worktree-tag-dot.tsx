import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'
import { resolveWorktreeTagColor } from '../../../../shared/worktree/worktree-tags'

export function WorktreeTagDot({
  tag,
  className
}: {
  tag: string
  className?: string
}): React.JSX.Element {
  const color = useAppStore((s) => resolveWorktreeTagColor(tag, s.worktreeTagColors))
  return (
    <span
      className={cn('size-1.5 shrink-0 rounded-full', className)}
      style={{ backgroundColor: color }}
      data-worktree-tag-color=""
    />
  )
}
