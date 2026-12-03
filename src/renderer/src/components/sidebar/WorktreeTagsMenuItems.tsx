import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { Settings2, Tag } from 'lucide-react'
import {
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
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
import { WorktreeTagDot } from './worktree-tag-dot'
import { findKnownWorktreeById } from '@/store/slices/worktrees/listing/detected-worktree-meta'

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
  // The menu's worktrees are a snapshot from when it opened; read tags live so checks follow clicks.
  const liveTags = useAppStore(
    useShallow((s) =>
      props.worktrees.map(
        (worktree) => findKnownWorktreeById(s, worktree.id, worktree.hostId)?.tags ?? worktree.tags
      )
    )
  )
  const worktrees = useMemo(
    () => props.worktrees.map((worktree, index) => ({ ...worktree, tags: liveTags[index] })),
    [props.worktrees, liveTags]
  )

  const createTag = (): void => {
    const [tag] = normalizeWorktreeTags([draft])
    if (!tag) {
      return
    }
    const state = useAppStore.getState()
    state.setWorktreeTags([...state.worktreeTags, tag])
    applyTagToggle(
      worktrees.filter((worktree) => worktreesTagState([worktree], tag) === false),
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
            checked={worktreesTagState(worktrees, tag)}
            onSelect={(event) => {
              event.preventDefault()
              applyTagToggle(worktrees, tag)
            }}
          >
            <WorktreeTagDot tag={tag} />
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
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            const state = useAppStore.getState()
            state.openSettingsPage()
            state.openSettingsTarget({ pane: 'worktree-tags', repoId: null })
          }}
        >
          <Settings2 className="size-3.5" />
          {translate('auto.components.sidebar.WorktreeTags.manageTags', 'Manage tags…')}
        </DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}
