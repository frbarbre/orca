import { getRepeatedStringFlag } from '../flags'
import { RuntimeClientError } from '../runtime-client'

export function getWorktreeTagFlags(flags: Map<string, string | boolean>): { tags?: string[] } {
  const tags = getRepeatedStringFlag(flags, 'tag')
  if (flags.get('clear-tags') === true) {
    if (tags.length > 0) {
      throw new RuntimeClientError('invalid_argument', 'Choose either --tag or --clear-tags.')
    }
    return { tags: [] }
  }
  return tags.length > 0 ? { tags } : {}
}
