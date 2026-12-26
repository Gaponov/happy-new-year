import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { secretIds } from '../../config/secrets/index.ts'
import { secretAudioUrls } from './secret-urls.ts'

test('семь уникальных локальных WAV по базовому пути, с корректным RIFF и непустыми данными', () => {
  const urls = secretAudioUrls('/happy-new-year/')
  assert.deepEqual(Object.keys(urls), [...secretIds])
  const contents = []
  for (const id of secretIds) {
    assert.equal(urls[id], '/happy-new-year/audio/' + id + '.wav')
    const bytes = readFileSync(new URL('../../../../public/audio/' + id + '.wav', import.meta.url))
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
    assert.equal(bytes.toString('ascii', 8, 12), 'WAVE')
    assert.ok(bytes.length > 44)
    contents.push(bytes.toString('base64'))
  }
  assert.equal(new Set(contents).size, 7)
  assert.equal(secretAudioUrls('/')['lamp-switch'], '/audio/lamp-switch.wav')
})
