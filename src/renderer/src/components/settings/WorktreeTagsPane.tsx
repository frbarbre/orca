import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { isImeOwnedKeyboardEvent } from '@/lib/ime-composition-keyboard-event'
import { getIndexedAllWorktrees } from '@/store/worktree-repo-index'
import { selectWorktreesByRepo } from '@/store/workspace-record-selectors'
import {
  hasWorktreeTag,
  normalizeWorktreeTags,
  resolveWorktreeTagColor,
  WORKTREE_TAG_PALETTE
} from '../../../../shared/worktree/worktree-tags'
import { useKnownWorktreeTags } from '../sidebar/use-known-worktree-tags'
import {
  deleteWorktreeTag,
  renameWorktreeTag,
  setWorktreeTagColor
} from '../sidebar/worktree-tag-management'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '../ui/dropdown-menu'

function paletteLabel(id: (typeof WORKTREE_TAG_PALETTE)[number]['id']): string {
  const labels = {
    red: translate('worktreeTagSettings.colors.red', 'Red'),
    orange: translate('worktreeTagSettings.colors.orange', 'Orange'),
    yellow: translate('worktreeTagSettings.colors.yellow', 'Yellow'),
    green: translate('worktreeTagSettings.colors.green', 'Green'),
    teal: translate('worktreeTagSettings.colors.teal', 'Teal'),
    cyan: translate('worktreeTagSettings.colors.cyan', 'Cyan'),
    blue: translate('worktreeTagSettings.colors.blue', 'Blue'),
    violet: translate('worktreeTagSettings.colors.violet', 'Violet'),
    fuchsia: translate('worktreeTagSettings.colors.fuchsia', 'Fuchsia'),
    pink: translate('worktreeTagSettings.colors.pink', 'Pink')
  }
  return labels[id]
}

function TagColorMenu({ tag }: { tag: string }): React.JSX.Element {
  const chosen = useAppStore((s) => s.worktreeTagColors[tag.toLowerCase()])
  const color = useAppStore((s) => resolveWorktreeTagColor(tag, s.worktreeTagColors))
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={translate('worktreeTagSettings.colorFor', 'Colour for {{value0}}', {
            value0: tag
          })}
        >
          <span className="size-3 rounded-full" style={{ backgroundColor: color }} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        <DropdownMenuRadioGroup
          value={chosen ?? ''}
          onValueChange={(value) => setWorktreeTagColor(tag, value)}
        >
          {WORKTREE_TAG_PALETTE.map((entry) => (
            <DropdownMenuRadioItem key={entry.id} value={entry.color}>
              <span className="size-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {paletteLabel(entry.id)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={chosen === undefined}
          onSelect={() => setWorktreeTagColor(tag, null)}
        >
          {translate('worktreeTagSettings.resetColor', 'Colour from name')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function TagRow({ tag, usage }: { tag: string; usage: number }): React.JSX.Element {
  const [draft, setDraft] = useState(tag)
  const commit = (): void => {
    if (draft.trim() && draft.trim() !== tag) {
      renameWorktreeTag(tag, draft)
    } else {
      setDraft(tag)
    }
  }
  return (
    <div
      className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent/60"
      data-worktree-tag-row={tag}
    >
      <TagColorMenu tag={tag} />
      <Input
        density="compact"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (isImeOwnedKeyboardEvent(event)) {
            return
          }
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
          } else if (event.key === 'Escape') {
            setDraft(tag)
          }
        }}
        aria-label={translate('worktreeTagSettings.rename', 'Rename {{value0}}', { value0: tag })}
        className="max-w-64"
      />
      <span className="flex-1 text-xs text-muted-foreground">
        {translate('worktreeTagSettings.usage', '{{count}} workspaces', { count: usage })}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={translate('worktreeTagSettings.delete', 'Delete {{value0}}', { value0: tag })}
        onClick={() => deleteWorktreeTag(tag)}
      >
        <Trash2 />
      </Button>
    </div>
  )
}

export function WorktreeTagsPane(): React.JSX.Element {
  const knownTags = useKnownWorktreeTags()
  const worktreesByRepo = useAppStore((s) => selectWorktreesByRepo(s))
  const usage = useMemo(() => {
    const worktrees = getIndexedAllWorktrees(worktreesByRepo)
    return new Map(
      knownTags.map((tag) => [
        tag,
        worktrees.filter((worktree) => hasWorktreeTag(worktree.tags, tag)).length
      ])
    )
  }, [knownTags, worktreesByRepo])
  const [draft, setDraft] = useState('')
  const createTag = (): void => {
    const [tag] = normalizeWorktreeTags([draft])
    if (tag) {
      const state = useAppStore.getState()
      state.setWorktreeTags([...state.worktreeTags, tag])
    }
    setDraft('')
  }

  return (
    <div className="flex flex-col gap-1" data-testid="worktree-tag-settings">
      {knownTags.length === 0 ? (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">
          {translate('worktreeTagSettings.empty', 'No tags yet.')}
        </p>
      ) : (
        knownTags.map((tag) => <TagRow key={tag} tag={tag} usage={usage.get(tag) ?? 0} />)
      )}
      <div className="px-2 pt-2">
        <Input
          density="compact"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !isImeOwnedKeyboardEvent(event)) {
              event.preventDefault()
              createTag()
            }
          }}
          placeholder={translate('auto.components.sidebar.WorktreeTags.newTag', 'New tag…')}
          aria-label={translate('auto.components.sidebar.WorktreeTags.newTag', 'New tag…')}
          className="max-w-64"
        />
      </div>
    </div>
  )
}
