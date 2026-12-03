import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from './settings-search-keywords'

export const getWorktreeTagsSearchEntries = createLocalizedCatalog(() => [
  {
    title: translate('worktreeTagSettings.title', 'Tags'),
    description: translate(
      'worktreeTagSettings.description',
      'Rename, recolour and delete the tags you put on workspaces.'
    ),
    keywords: [
      ...translateSearchKeyword('worktreeTagSettings.search.tag', 'tag'),
      ...translateSearchKeyword('worktreeTagSettings.search.label', 'label'),
      ...translateSearchKeyword('worktreeTagSettings.search.color', 'color'),
      ...translateSearchKeyword('worktreeTagSettings.search.rename', 'rename')
    ]
  }
])
