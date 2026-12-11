import {
  CI_TRIAGE_PROMPT,
  PROJECT_PROMPTS,
  fail,
  globalPrompts,
  isFailure,
  type Failure,
  type GlobalPrompt,
  type ProjectPrompt,
  type PromptEdit,
  type PromptEntry,
  type PromptLookup,
  type PromptRepo,
  type PromptSources,
  type PromptValue
} from './prompt-definitions'

function resolveRepo(
  repos: readonly PromptRepo[],
  selector: string
): { ok: true; repo: PromptRepo } | Failure {
  const byId = repos.filter((repo) => repo.id === selector)
  const lowered = selector.toLowerCase()
  const matches =
    byId.length > 0
      ? byId
      : repos.filter((repo) => repo.displayName.toLowerCase() === lowered || repo.path === selector)
  if (matches.length === 0) {
    return fail(`No project matches "${selector}".`)
  }
  if (matches.length > 1) {
    return fail(
      `"${selector}" matches several projects (${matches.map((repo) => repo.id).join(', ')}); pass its id.`
    )
  }
  return { ok: true, repo: matches[0] }
}

function canonicalKey(sources: PromptSources, key: string): string {
  const trimmed = key.trim().replace(/^\//, '')
  const bySkill = globalPrompts(sources).find((prompt) => prompt.skill === trimmed)
  return bySkill?.key ?? trimmed
}

function toEntry(
  prompt: { key: string; label: string; skill?: string },
  value: PromptValue,
  repo?: PromptRepo
): PromptEntry {
  return {
    key: prompt.key,
    label: prompt.label,
    ...(prompt.skill ? { skill: prompt.skill } : {}),
    ...(repo ? { project: { id: repo.id, name: repo.displayName } } : {}),
    text: value.text,
    customized: value.customized
  }
}

function projectEntries(
  sources: PromptSources,
  repo: PromptRepo,
  onlyCustomized: boolean
): PromptEntry[] {
  return PROJECT_PROMPTS.flatMap((prompt) => {
    const value = prompt.read(sources, repo)
    if (isFailure(value)) {
      return []
    }
    const alwaysShown = prompt === CI_TRIAGE_PROMPT
    return !onlyCustomized || value.customized || alwaysShown ? [toEntry(prompt, value, repo)] : []
  })
}

/** Without a project, project prompts are listed only where they differ from the global ones. */
export function listPrompts(
  sources: PromptSources,
  filter: { project?: string }
): PromptEntry[] | Failure {
  const globals = globalPrompts(sources).map((prompt) => toEntry(prompt, prompt.read(sources)))
  if (filter.project === undefined) {
    return [...globals, ...sources.repos.flatMap((repo) => projectEntries(sources, repo, true))]
  }
  const resolved = resolveRepo(sources.repos, filter.project)
  return resolved.ok ? [...globals, ...projectEntries(sources, resolved.repo, false)] : resolved
}

type Located =
  | { ok: true; scope: 'global'; prompt: GlobalPrompt }
  | { ok: true; scope: 'project'; prompt: ProjectPrompt; repo: PromptRepo }
  | Failure

function locate(sources: PromptSources, lookup: PromptLookup): Located {
  const key = canonicalKey(sources, lookup.key)
  const projectPrompt = PROJECT_PROMPTS.find((prompt) => prompt.key === key)
  if (lookup.project !== undefined) {
    if (!projectPrompt) {
      return fail(`${key} is not a project prompt; leave out --project.`)
    }
    const resolved = resolveRepo(sources.repos, lookup.project)
    return resolved.ok
      ? { ok: true, scope: 'project', prompt: projectPrompt, repo: resolved.repo }
      : resolved
  }
  const globalPrompt = globalPrompts(sources).find((prompt) => prompt.key === key)
  if (globalPrompt) {
    return { ok: true, scope: 'global', prompt: globalPrompt }
  }
  if (projectPrompt) {
    return fail(`${key} belongs to a project; pass --project <name or id>.`)
  }
  return fail(`No prompt is called "${lookup.key}". Run orca prompts list to see them.`)
}

export function getPrompt(
  sources: PromptSources,
  lookup: PromptLookup
): { ok: true; prompt: PromptEntry } | Failure {
  const located = locate(sources, lookup)
  if (!located.ok) {
    return located
  }
  if (located.scope === 'global') {
    return { ok: true, prompt: toEntry(located.prompt, located.prompt.read(sources)) }
  }
  const value = located.prompt.read(sources, located.repo)
  return isFailure(value)
    ? value
    : { ok: true, prompt: toEntry(located.prompt, value, located.repo) }
}

/** `text: null` puts the prompt back to its default. */
export function planPromptEdit(
  sources: PromptSources,
  request: PromptLookup & { text: string | null }
): { ok: true; edit: PromptEdit } | Failure {
  const located = locate(sources, request)
  if (!located.ok) {
    return located
  }
  const { text } = request
  if (text !== null && !text.trim()) {
    return fail('The prompt is empty; use orca prompts reset to go back to the default.')
  }
  if (located.scope === 'global') {
    const { maxLength } = located.prompt
    if (text !== null && maxLength !== undefined && text.length > maxLength) {
      return fail(`${located.prompt.key} must be at most ${maxLength} characters.`)
    }
    const edit = located.prompt.write(sources, text)
    return isFailure(edit) ? edit : { ok: true, edit }
  }
  const edit = located.prompt.write(sources, located.repo, text)
  return isFailure(edit) ? edit : { ok: true, edit }
}
