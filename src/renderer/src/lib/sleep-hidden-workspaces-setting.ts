import type { GlobalSettings } from '../../../shared/global-settings-types'

export function sleepHiddenWorkspacesEnabled(
  settings: Pick<GlobalSettings, 'sleepHiddenWorkspaces'> | null | undefined
): boolean {
  return settings?.sleepHiddenWorkspaces !== false
}
