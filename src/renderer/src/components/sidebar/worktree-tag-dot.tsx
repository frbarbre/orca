import { cn } from '@/lib/utils'
import { worktreeTagColor } from '../../../../shared/worktree/worktree-tags'

export function WorktreeTagDot({
  tag,
  className
}: {
  tag: string
  className?: string
}): React.JSX.Element {
  return (
    <span
      className={cn('size-1.5 shrink-0 rounded-full', className)}
      style={{ backgroundColor: worktreeTagColor(tag) }}
      data-worktree-tag-color=""
    />
  )
}
