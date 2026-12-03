import { translate } from '@/i18n/i18n'
import { SettingsSection } from './SettingsSection'
import { WorktreeTagsPane } from './WorktreeTagsPane'
import type { SettingsRenderContext } from './settings-render-context'

export function renderWorktreeTagsSettingsSection(
  context: SettingsRenderContext
): React.JSX.Element {
  const { navigation, view } = context
  return (
    <SettingsSection
      id="worktree-tags"
      title={translate('worktreeTagSettings.title', 'Tags')}
      description={translate(
        'worktreeTagSettings.description',
        'Rename, recolour and delete the tags you put on workspaces.'
      )}
      searchEntries={navigation.getSectionSearchEntries('worktree-tags')}
    >
      {view.isSectionMounted('worktree-tags') ? <WorktreeTagsPane /> : null}
    </SettingsSection>
  )
}
