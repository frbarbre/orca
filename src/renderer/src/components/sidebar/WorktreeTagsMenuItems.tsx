import { useState } from 'react'
import { Tag } from 'lucide-react'
import {
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from '@/components/ui/dropdown-menu'
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { isImeOwnedKeyboardEvent } from '@/lib/ime-composition-keyboard-event'
import type { Worktree } from '../../../../shared/worktree/types'
import {
  normalizeWorktreeTags,
  planWorktreeTagToggle,
  worktreesTagState
} from '../../../../shared/worktree/worktree-tags'
import { useKnownWorktreeTags } from './use-known-worktree-tags'

function applyTagToggle(worktrees: readonly Worktree[], tag: string): void {
  const { updateWorktreeMeta } = useAppStore.getState()
  for (const { worktree, tags } of planWorktreeTagToggle(worktrees, tag)) {
    void updateWorktreeMeta(worktree.id, { tags }, { executionHostId: worktree.hostId ?? 'local' })
  }
}

export function WorktreeTagsMenuItems(props: {
  worktrees: readonly Worktree[]
  disabled: boolean
}): React.JSX.Element {
  const knownTags = useKnownWorktreeTags()
  const [draft, setDraft] = useState('')

  const createTag = (): void => {
    const [tag] = normalizeWorktreeTags([draft])
    if (!tag) {
      return
    }
    const state = useAppStore.getState()
    state.setWorktreeTags([...state.worktreeTags, tag])
    applyTagToggle(
      props.worktrees.filter((worktree) => worktreesTagState([worktree], tag) === false),
      tag
    )
    setDraft('')
  }

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger disabled={props.disabled}>
        <Tag className="size-3.5" />
        {translate('auto.components.sidebar.WorktreeTags.tags', 'Tags')}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-48" data-testid="worktree-tags-menu">
        {knownTags.map((tag) => (
          <DropdownMenuCheckboxItem
            key={tag}
            checked={worktreesTagState(props.worktrees, tag)}
            onSelect={(event) => {
              event.preventDefault()
              applyTagToggle(props.worktrees, tag)
            }}
          >
            {tag}
          </DropdownMenuCheckboxItem>
        ))}
        {knownTags.length > 0 && <DropdownMenuSeparator />}
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            // Keeps the menu's typeahead from swallowing typed characters; Escape must still close it.
            if (event.key !== 'Escape') {
              event.stopPropagation()
            }
            if (event.key === 'Enter' && !isImeOwnedKeyboardEvent(event)) {
              event.preventDefault()
              createTag()
            }
          }}
          placeholder={translate('auto.components.sidebar.WorktreeTags.newTag', 'New tag…')}
          aria-label={translate('auto.components.sidebar.WorktreeTags.newTag', 'New tag…')}
          className="mx-1 my-1 w-[calc(100%-0.5rem)] rounded-[5px] border border-border bg-transparent px-2 py-1 text-[12px] outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}
