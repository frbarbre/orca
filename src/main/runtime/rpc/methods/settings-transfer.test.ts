import '../unused-default-rpc-methods.test-fixture'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { OrcaRuntimeService } from '../../orca-runtime'
import { RpcDispatcher } from '../dispatcher'

const relay = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('../../../host/settings-transfer-cli-port', () => ({
  requestSettingsTransfer: relay.request
}))

import { SETTINGS_TRANSFER_METHODS } from './settings-transfer'

function call(method: string, params?: Record<string, unknown>) {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the handlers never touch the runtime.
  const dispatcher = new RpcDispatcher({
    runtime: { getRuntimeId: () => 'test-runtime' } as unknown as OrcaRuntimeService,
    methods: SETTINGS_TRANSFER_METHODS
  })
  return dispatcher.dispatch({ id: 'req-1', authToken: 'tok', method, params })
}

describe('settings transfer RPC', () => {
  beforeEach(() => relay.request.mockReset())

  it("exports through the window's settings export", async () => {
    relay.request.mockResolvedValue({ text: '{"format":"orca-settings"}' })

    const response = await call('settingsTransfer.export')

    expect(relay.request).toHaveBeenCalledWith({ kind: 'export' })
    expect(response).toMatchObject({ ok: true, result: { text: '{"format":"orca-settings"}' } })
  })

  it("imports through the window's settings import", async () => {
    relay.request.mockResolvedValue({ summary: '3 settings' })

    const response = await call('settingsTransfer.import', { text: '{}' })

    expect(relay.request).toHaveBeenCalledWith({ kind: 'import', text: '{}' })
    expect(response).toMatchObject({ ok: true, result: { summary: '3 settings' } })
  })

  it("lists, reads and sets prompts through the window's prompt catalog", async () => {
    const prompt = { key: 'review', label: 'Review', text: 'x', customized: true }
    relay.request.mockResolvedValue({ prompt })

    await call('prompts.list', { project: 'orca' })
    await call('prompts.get', { key: 'review' })
    const response = await call('prompts.set', { key: 'ci-triage', project: 'orca', text: null })

    expect(relay.request.mock.calls).toEqual([
      [{ kind: 'prompts-list', project: 'orca' }],
      [{ kind: 'prompts-get', key: 'review' }],
      [{ kind: 'prompts-set', key: 'ci-triage', project: 'orca', text: null }]
    ])
    expect(response).toMatchObject({ ok: true, result: { prompt } })
  })

  it("lists, reads and sets skill overrides through the window's skill catalog", async () => {
    const skill = { name: 'orca-quick-fix', overridden: true }
    relay.request.mockResolvedValue({ skill })

    await call('skillOverrides.list')
    await call('skillOverrides.get', { name: 'orca-quick-fix' })
    const response = await call('skillOverrides.set', { name: 'orca-quick-fix', text: '# Mine' })

    expect(relay.request.mock.calls).toEqual([
      [{ kind: 'skill-overrides-list' }],
      [{ kind: 'skill-overrides-get', name: 'orca-quick-fix' }],
      [{ kind: 'skill-overrides-set', name: 'orca-quick-fix', text: '# Mine' }]
    ])
    expect(response).toMatchObject({ ok: true, result: { skill } })
  })

  it('refuses a prompt set without a text or an explicit reset', async () => {
    const response = await call('prompts.set', { key: 'review' })

    expect(response).toMatchObject({ ok: false })
    expect(relay.request).not.toHaveBeenCalled()
  })
})
