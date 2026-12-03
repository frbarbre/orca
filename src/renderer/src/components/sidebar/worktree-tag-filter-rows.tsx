import { Tag } from 'lucide-react'
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { hasWorktreeTag } from '../../../../shared/worktree/worktree-tags'
import { FilterToggleRow } from './FilterToggleRow'
import { useKnownWorktreeTags } from './use-known-worktree-tags'
import { toggleTag } from './worktree-tag-filter-actions'

/** Fork: "Show only tags", rendered after the shared filter rows. */
export function WorktreeTagFilterRows(): React.JSX.Element | null {
  const knownTags = useKnownWorktreeTags()
  const worktreeTagFilter = useAppStore((s) => s.worktreeTagFilter)
  const setWorktreeTagFilter = useAppStore((s) => s.setWorktreeTagFilter)
  if (knownTags.length === 0) {
    return null
  }
  return (
    <div data-testid="worktree-tag-filter-rows">
      <div className="px-2 pt-1.5 pb-0.5 text-[11px] font-medium text-muted-foreground">
        {translate('auto.components.sidebar.WorktreeTags.showOnlyTags', 'Show only tags')}
      </div>
      {knownTags.map((tag) => (
        <FilterToggleRow
          key={tag}
          icon={<Tag className="size-3.5" />}
          label={tag}
          ariaLabel={translate(
            'auto.components.sidebar.WorktreeTags.showOnlyTagAria',
            'Show only workspaces tagged {{value0}}',
            { value0: tag }
          )}
          checked={hasWorktreeTag(worktreeTagFilter, tag)}
          onChange={() => setWorktreeTagFilter(toggleTag(worktreeTagFilter, tag))}
        />
      ))}
    </div>
  )
}
