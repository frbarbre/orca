import { translate } from '@/i18n/i18n'
import type { WorktreeCardProperty } from '../../../../shared/ui-chrome-types'

type CardDisplayOption = { id: WorktreeCardProperty; readonly label: string }

const FORK_CARD_DISPLAY_OPTIONS: { after: WorktreeCardProperty; option: CardDisplayOption }[] = [
  {
    after: 'linear-issue',
    option: {
      id: 'linear-title',
      get label() {
        return translate(
          'auto.components.sidebar.SidebarWorkspaceOptionsMenu.linearTitle',
          'Linear title'
        )
      }
    }
  },
  {
    after: 'linear-issue',
    option: {
      id: 'linear-project',
      get label() {
        return translate(
          'auto.components.sidebar.SidebarWorkspaceOptionsMenu.linearProject',
          'Linear project'
        )
      }
    }
  },
  {
    after: 'jira-issue',
    option: {
      id: 'workspace-status',
      get label() {
        return translate(
          'auto.components.sidebar.SidebarWorkspaceOptionsMenu.workspaceStatus',
          'Workspace status'
        )
      }
    }
  },
  {
    after: 'jira-issue',
    option: {
      id: 'tags',
      get label() {
        return translate('auto.components.sidebar.SidebarWorkspaceOptionsMenu.tags', 'Tags')
      }
    }
  },
  {
    after: 'jira-issue',
    option: {
      id: 'pr-author',
      get label() {
        return translate(
          'auto.components.sidebar.SidebarWorkspaceOptionsMenu.prAuthor',
          'PR author'
        )
      }
    }
  },
  {
    after: 'jira-issue',
    option: {
      id: 'stack',
      get label() {
        return translate('auto.components.sidebar.SidebarWorkspaceOptionsMenu.stack', 'Stack')
      }
    }
  },
  {
    after: 'jira-issue',
    option: {
      id: 'pr-diff',
      get label() {
        return translate('auto.components.sidebar.SidebarWorkspaceOptionsMenu.prDiff', 'PR diff')
      }
    }
  },
  {
    after: 'host',
    option: {
      id: 'project',
      get label() {
        return translate(
          'auto.components.sidebar.SidebarWorkspaceOptionsMenu.2170d553cf',
          'Project'
        )
      }
    }
  }
]

/** Fork: slots the fork's card properties in after the upstream row they extend. */
export function withForkCardDisplayOptions(options: CardDisplayOption[]): CardDisplayOption[] {
  return options.flatMap((option) => [
    option,
    ...FORK_CARD_DISPLAY_OPTIONS.filter((fork) => fork.after === option.id).map(
      (fork) => fork.option
    )
  ])
}
