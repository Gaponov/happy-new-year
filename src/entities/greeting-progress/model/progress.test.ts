import { test } from 'node:test'
import assert from 'node:assert/strict'
import { secretIds } from '../../../shared/config/secrets/index.ts'
import { awaken, initialProgress, isComplete, lastFoundSecret, resetProgress, finishProgress, decodeProgress, encodeProgress } from './progress.ts'

test('все семь возможных последних находок: порядок, однократный переход и неизменность старых снимков', () => {
  for (const last of secretIds) {
    const order = [...secretIds.filter(id => id !== last).reverse(), last]
    let progress = initialProgress()
    assert.equal(lastFoundSecret(progress), null)
    for (const [index, id] of order.entries()) {
      const before = progress
      const result = awaken(before, id)
      assert.ok(result.discovered)
      assert.equal(result.id, id)
      assert.equal(result.becameLast, index === 6)
      assert.deepEqual(before.foundSecrets, order.slice(0, index))
      progress = result.progress
      assert.deepEqual(progress.foundSecrets, order.slice(0, index + 1))
      assert.equal(lastFoundSecret(progress), id)
      assert.equal(isComplete(progress), index === 6)
      assert.equal(progress.finaleCompleted, false)
      assert.deepEqual(awaken(progress, id), { progress, discovered: false })
    }
    assert.equal(lastFoundSecret(progress), last)
    assert.deepEqual(awaken(progress, last), { progress, discovered: false })
  }
})

test('неизвестные ID не меняют прогресс; повтор возвращает тот же снимок', () => {
  const progress = awaken(initialProgress(), 'mitten').progress
  for (const id of ['unknown', '', 'Lamp-Switch', 'mitten']) {
    const result = awaken(progress, id)
    assert.equal(result.progress, progress)
    assert.equal(result.discovered, false)
  }
})

test('завершение возможно только с семью находками и идемпотентно; сброс сохраняет звук', () => {
  let progress = { ...initialProgress(), soundEnabled: false }
  for (const id of secretIds) {
    assert.equal(finishProgress(progress), progress)
    progress = awaken(progress, id).progress
  }
  const completed = finishProgress(progress)
  assert.equal(completed.finaleCompleted, true)
  assert.equal(finishProgress(completed), completed)
  assert.deepEqual(completed.foundSecrets, secretIds)
  assert.equal(completed.soundEnabled, false)
  const reset = resetProgress(completed)
  assert.deepEqual(reset, { ...initialProgress(), soundEnabled: false })
  assert.equal(lastFoundSecret(reset), null)
  assert.ok(awaken(reset, 'mitten').discovered)
  assert.deepEqual(resetProgress(initialProgress()), initialProgress())
})

test('v1: сохраняются только настоящий выключатель и настройка звука', () => {
  assert.deepEqual(decodeProgress(null), initialProgress())
  const expected = { ...awaken(initialProgress(), 'lamp-switch').progress, soundEnabled: false }
  assert.deepEqual(decodeProgress(JSON.stringify({version:1,foundSecrets:['lamp-switch','lamp-switch','woodpile','unknown'],soundEnabled:false})), expected)
  assert.deepEqual(decodeProgress(JSON.stringify({version:1,foundSecrets:secretIds.filter(id=>id!=='lamp-switch'),soundEnabled:false})), {...initialProgress(), soundEnabled:false})
  assert.deepEqual(decodeProgress(JSON.stringify({version:1,foundSecrets:secretIds,soundEnabled:true})).foundSecrets, ['lamp-switch'])
})

test('v2: round-trip сохраняет порядок, последнюю находку, звук и отметку финала', () => {
  const full = [...secretIds].reverse().reduce((p,id)=>awaken(p,id).progress, initialProgress())
  for(const progress of [initialProgress(), awaken(initialProgress(),'mitten').progress, full, finishProgress(full)]) {
    const muted = {...progress,soundEnabled:false}
    const raw = encodeProgress(muted)
    assert.equal(JSON.parse(raw).version, 2)
    assert.deepEqual(decodeProgress(raw), muted)
    assert.equal(lastFoundSecret(decodeProgress(raw)), lastFoundSecret(muted))
    assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), ['version','foundSecrets','soundEnabled','finaleCompleted'].sort())
  }
})

test('v2: дубликаты и неизвестные ID фильтруются, неполная отметка финала снимается', () => {
  const partial = decodeProgress(JSON.stringify({version:2,foundSecrets:['mitten','unknown','mitten','lamp-switch','woodpile','lamp-switch'],soundEnabled:false,finaleCompleted:true}))
  assert.deepEqual(partial, { foundSecrets:['mitten','lamp-switch','woodpile'], soundEnabled:false, finaleCompleted:false })
  assert.equal(lastFoundSecret(partial), 'woodpile')
  const order = [...secretIds].reverse()
  for (const finaleCompleted of [false,true]) {
    const full = decodeProgress(JSON.stringify({version:2,foundSecrets:[...order,'unknown',order[0]],soundEnabled:true,finaleCompleted}))
    assert.deepEqual(full, {foundSecrets:order,soundEnabled:true,finaleCompleted})
    assert.equal(lastFoundSecret(full), order.at(-1))
  }
})

test('повреждённые записи, обязательные поля неверного типа и неизвестные версии не принимаются', () => {
  const invalid = [
    '{', 'null', '[]', '{}', '{"version":99}', '{"version":2}',
    '{"version":1,"foundSecrets":[3],"soundEnabled":true}',
    '{"version":1,"foundSecrets":[],"soundEnabled":"yes"}',
    '{"version":2,"foundSecrets":[],"soundEnabled":true}',
    '{"version":2,"foundSecrets":[],"soundEnabled":true,"finaleCompleted":"yes"}',
    '{"version":2,"foundSecrets":[null],"soundEnabled":true,"finaleCompleted":false}',
    '{"version":2,"foundSecrets":{},"soundEnabled":true,"finaleCompleted":false}',
    '{"version":2,"foundSecrets":[],"soundEnabled":0,"finaleCompleted":false}',
    '{"version":"2","foundSecrets":[],"soundEnabled":true,"finaleCompleted":false}',
    '{"version":3,"foundSecrets":[],"soundEnabled":true,"finaleCompleted":false}',
  ]
  for (const raw of invalid) assert.throws(() => decodeProgress(raw), raw)
})
