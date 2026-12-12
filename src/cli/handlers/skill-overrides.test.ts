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

const QUICK_FIX = {
  name: 'orca-quick-fix',
  overridden: true,
  override: '# Mine\n\n{{prompt}}',
  base: '# Quick fix',
  content: '# Mine\n\nFix it.'
}
const CREATE_PR = {
  name: 'orca-create-pr',
  overridden: false,
  override: null,
  base: '# Create PR',
  content: '# Create PR'
}

describe('orca skills override', () => {
  let dir: string
  let log: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.restoreAllMocks()
    callMock.mockReset()
    process.exitCode = undefined
    dir = mkdtempSync(join(tmpdir(), 'orca-skill-overrides-cli-'))
    log = vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('lists every Orca skill and whether it is overridden', async () => {
    queueFixtures(callMock, okFixture('req_list', { skills: [QUICK_FIX, CREATE_PR] }))

    await main(['skills', 'override', 'list'], dir)

    expect(callMock).toHaveBeenCalledWith('skillOverrides.list', {})
    const printed = log.mock.calls.map((args) => String(args[0])).join('\n')
    expect(printed).toContain('orca-quick-fix  (overridden)')
    expect(printed).toContain('orca-create-pr  (base)')
  })

  it('prints the override to edit, or the base skill with --base', async () => {
    queueFixtures(
      callMock,
      okFixture('req_get', { skill: QUICK_FIX }),
      okFixture('req_get_base', { skill: QUICK_FIX })
    )

    await main(['skills', 'override', 'show', 'orca-quick-fix'], dir)
    await main(['skills', 'override', 'show', 'orca-quick-fix', '--base'], dir)

    expect(callMock).toHaveBeenCalledWith('skillOverrides.get', { name: 'orca-quick-fix' })
    expect(log).toHaveBeenNthCalledWith(1, '# Mine\n\n{{prompt}}')
    expect(log).toHaveBeenNthCalledWith(2, '# Quick fix')
  })

  it('sets an override from a file', async () => {
    const file = join(dir, 'quick-fix.md')
    writeFileSync(file, '# Mine\n\n{{prompt}}\n')
    queueFixtures(callMock, okFixture('req_set', { skill: QUICK_FIX }))

    await main(['skills', 'override', 'set', 'orca-quick-fix', '--body-file', file], dir)

    expect(callMock).toHaveBeenCalledWith('skillOverrides.set', {
      name: 'orca-quick-fix',
      text: '# Mine\n\n{{prompt}}\n'
    })
    expect(process.exitCode).toBeUndefined()
  })

  it('resets a skill to the base one', async () => {
    queueFixtures(callMock, okFixture('req_reset', { skill: CREATE_PR }))

    await main(['skills', 'override', 'reset', 'orca-create-pr'], dir)

    expect(callMock).toHaveBeenCalledWith('skillOverrides.set', {
      name: 'orca-create-pr',
      text: null
    })
  })
})
