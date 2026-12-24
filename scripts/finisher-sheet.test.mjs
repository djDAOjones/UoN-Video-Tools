// The Finisher's own translation sheet, read as scripts/translations.mjs reads it: through Vite's module runner, from
// the Finisher's folder and no config (UVT-37). The sheet takes code from shared/, outside that folder, and
// `translations.mjs check` reports a sheet it cannot read without failing, so this is what fails. The tests in
// translations.test.mjs give the Finisher's rows from a stand-in; Name Graphics' real sheet is read there.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import { runnerImport } from 'vite'
import { finisherSources, ROOT } from './translations.mjs'

test("the Finisher's own sheet loads, and gives every message of its English table, in its order", async () => {
  const { rows } = await finisherSources()
  const { module: shared } = await runnerImport('/shared/i18n/messages.ts', { root: ROOT, configFile: false, logLevel: 'error' })
  const { module: own } = await runnerImport('/src/i18n/en-GB.ts', { root: join(ROOT, 'finisher'), configFile: false, logLevel: 'error' })
  const messages = shared.messagesOf(own.enGB)
  assert.ok(messages.length > 0, 'the English table has messages')
  assert.deepEqual(
    rows.map(({ key, english }) => ({ key, english })),
    messages,
  )
})
