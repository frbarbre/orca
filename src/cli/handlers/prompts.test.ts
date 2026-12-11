import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const callMock = vi.fn()

vi.mock('../runtime-client', () => {
  class RuntimeClient {
    readonly isRemote = false
    call = callMock
    getCliStatus = vi.fn()
    openOrca = vi.fn()
  }

  class RuntimeClientError extends Error {
    readonly code: string

    constructor(code: string, message: string) {
      super(message)
      this.code = code
    }
  }

  class RuntimeRpcFailureError extends RuntimeClientError {
    readonly response: unknown

    constructor(response: unknown) {
      super('runtime_error', 'runtime_error')
      this.response = response
    }
  }

  return { RuntimeClient, RuntimeClientError, RuntimeRpcFailureError }
})

import { main } from '../index'
import { okFixture, queueFixtures } from '../test-fixtures'

const REVIEW = {
  key: 'review',
  label: 'Review inbox › Review',
  skill: 'orca-review-pr',
  text: 'Review it.',
  customized: true
}
const TRIAGE = {
  key: 'ci-triage',
  label: 'CI triage',
  project: { id: 'repo-1', name: 'orca' },
  text: 'Rerun flakes.',
  customized: false
}

describe('orca prompts', () => {
  let dir: string
  let log: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.restoreAllMocks()
    callMock.mockReset()
    process.exitCode = undefined
    dir = mkdtempSync(join(tmpdir(), 'orca-prompts-cli-'))
    log = vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('lists every prompt with its key, skill, project and whether it is customized', async () => {
    queueFixtures(callMock, okFixture('req_list', { prompts: [REVIEW, TRIAGE] }))

    await main(['prompts', 'list', '--project', 'orca'], dir)

    expect(callMock).toHaveBeenCalledWith('prompts.list', { project: 'orca' })
    const printed = log.mock.calls.map((args) => String(args[0])).join('\n')
    expect(printed).toContain('review')
    expect(printed).toContain('/orca-review-pr')
    expect(printed).toContain('customized')
    expect(printed).toContain('ci-triage')
    expect(printed).toContain('orca')
  })

  it('prints only the prompt text for show, so it can be piped to a file', async () => {
    queueFixtures(callMock, okFixture('req_get', { prompt: REVIEW }))

    await main(['prompts', 'show', 'orca-review-pr'], dir)

    expect(callMock).toHaveBeenCalledWith('prompts.get', { key: 'orca-review-pr' })
    expect(log).toHaveBeenCalledWith('Review it.')
  })

  it('sets a prompt from a file', async () => {
    const file = join(dir, 'triage.md')
    writeFileSync(file, 'Rerun flakes.\n')
    queueFixtures(callMock, okFixture('req_set', { prompt: TRIAGE }))

    await main(['prompts', 'set', 'ci-triage', '--project', 'orca', '--body-file', file], dir)

    expect(callMock).toHaveBeenCalledWith('prompts.set', {
      key: 'ci-triage',
      project: 'orca',
      text: 'Rerun flakes.\n'
    })
    expect(process.exitCode).toBeUndefined()
  })

  it('resets a prompt to its default', async () => {
    queueFixtures(callMock, okFixture('req_reset', { prompt: REVIEW }))

    await main(['prompts', 'reset', 'review'], dir)

    expect(callMock).toHaveBeenCalledWith('prompts.set', { key: 'review', text: null })
  })
})
