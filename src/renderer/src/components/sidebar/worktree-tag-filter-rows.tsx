import { Tag } from 'lucide-react'
import {
  DropdownMenuCheckboxItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from '@/components/ui/dropdown-menu'
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { hasWorktreeTag } from '../../../../shared/worktree/worktree-tags'
import { useKnownWorktreeTags } from './use-known-worktree-tags'
import { toggleTag } from './worktree-tag-filter-actions'
import { WorktreeTagDot } from './worktree-tag-dot'

/** Fork: "Show only tags", a Card display-style submenu after the shared filter rows. */
export function WorktreeTagFilterRows(): React.JSX.Element | null {
  const knownTags = useKnownWorktreeTags()
  const worktreeTagFilter = useAppStore((s) => s.worktreeTagFilter)
  const setWorktreeTagFilter = useAppStore((s) => s.setWorktreeTagFilter)
  if (knownTags.length === 0) {
    return null
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className="text-[12px] font-medium">
        <Tag className="size-3.5 text-muted-foreground" />
        <span className="flex flex-1 items-center justify-between gap-3">
          {translate('auto.components.sidebar.WorktreeTags.showOnlyTags', 'Show only tags')}
          {worktreeTagFilter.length > 0 ? (
            <span className="text-muted-foreground">{worktreeTagFilter.length}</span>
          ) : null}
        </span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-56" data-testid="worktree-tag-filter-menu">
        {knownTags.map((tag) => (
          <DropdownMenuCheckboxItem
            key={tag}
            checked={hasWorktreeTag(worktreeTagFilter, tag)}
            onCheckedChange={() => setWorktreeTagFilter(toggleTag(worktreeTagFilter, tag))}
            onSelect={(event) => event.preventDefault()}
          >
            <WorktreeTagDot tag={tag} />
            {tag}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}
