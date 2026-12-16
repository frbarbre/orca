import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'orca.stackAutoMerge.armed'

export type ArmedStackAutoMerges = Readonly<Record<string, number>>

const EMPTY: ArmedStackAutoMerges = {}
const listeners = new Set<() => void>()
let cachedRaw: string | null = null
let cached: ArmedStackAutoMerges = EMPTY

// Why local storage: GitHub has no auto-merge for stacked PRs, so the intent lives on this machine.
export function readArmedStackAutoMerges(): ArmedStackAutoMerges {
  let raw: string | null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return EMPTY
  }
  if (raw === cachedRaw) {
    return cached
  }
  cachedRaw = raw
  cached = parseArmed(raw)
  return cached
}

function parseArmed(raw: string | null): ArmedStackAutoMerges {
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return EMPTY
    }
    return Object.fromEntries(
      Object.entries(parsed).filter((pair): pair is [string, number] => typeof pair[1] === 'number')
    )
  } catch {
    return EMPTY
  }
}

function writeArmed(next: ArmedStackAutoMerges): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // A blocked store only forgets the armed stacks on the next launch.
  }
  for (const listener of listeners) {
    listener()
  }
}

export function armStackAutoMerge(worktreeId: string, prNumber: number): void {
  writeArmed({ ...readArmedStackAutoMerges(), [worktreeId]: prNumber })
}

export function disarmStackAutoMerge(worktreeId: string): void {
  const current = readArmedStackAutoMerges()
  if (!(worktreeId in current)) {
    return
  }
  const { [worktreeId]: _removed, ...rest } = current
  writeArmed(rest)
}

export function subscribeArmedStackAutoMerges(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useArmedStackAutoMerge(worktreeId: string): number | null {
  return useSyncExternalStore(
    subscribeArmedStackAutoMerges,
    () => readArmedStackAutoMerges()[worktreeId] ?? null
  )
}
