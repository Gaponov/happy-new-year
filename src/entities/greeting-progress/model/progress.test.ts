import { test } from 'node:test'
import assert from 'node:assert/strict'
import { awaken, initialProgress, decodeProgress, encodeProgress } from './progress.ts'

test('активация уникальна, временные детали не засчитываются', () => {
  let progress = initialProgress()
  for (const id of ['woodpile', 'bakery-bell', 'weathercock', 'tree-plug', 'mitten', 'frozen-bell']) {
    assert.deepEqual(awaken(progress, id), { progress, discovered: false })
  }
  const first = awaken(progress, 'lamp-switch'); assert.equal(first.discovered, true)
  progress = first.progress
  for (let i = 0; i < 10; i++) assert.deepEqual(awaken(progress, 'lamp-switch'), { progress, discovered: false })
  assert.deepEqual(progress.foundSecrets, ['lamp-switch'])
})
test('формат v1, round-trip и фильтрация', () => {
  assert.deepEqual(decodeProgress(null), initialProgress())
  const progress = { ...awaken(initialProgress(), 'lamp-switch').progress, soundEnabled: false }
  assert.deepEqual(decodeProgress(encodeProgress(progress)), progress)
  assert.deepEqual(decodeProgress(JSON.stringify({version:1,foundSecrets:['lamp-switch','lamp-switch','woodpile','unknown'],soundEnabled:false})), progress)
})
test('повреждённые записи не принимаются', () => {
  for (const raw of ['{', 'null', '{}', '{"version":2}', '{"version":1,"foundSecrets":[3],"soundEnabled":true}', '{"version":1,"foundSecrets":[],"soundEnabled":"yes"}']) assert.throws(() => decodeProgress(raw))
})
