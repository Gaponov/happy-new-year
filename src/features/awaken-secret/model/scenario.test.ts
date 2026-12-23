import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAwakening } from './scenario.ts'
import { greetingKey } from '../../../shared/lib/storage/index.ts'
function fixture(raw: string | null = null) {
  const data = new Map<string,string>(raw === null ? [] : [[greetingKey,raw]])
  return {data,get: () => ({ getItem: (key:string) => data.get(key) ?? null, setItem: (key:string,value:string) => {data.set(key,value)} })}
}
test('запись до события, уникальный звук, восстановление без события', () => {
  const {data,get} = fixture(); const scene = createAwakening(get, () => 123)
  let plays=0
  scene.attachAudio({play:()=>{ assert.ok(data.has(greetingKey)); plays++ },stop:()=>{}})
  assert.equal(scene.select('woodpile'),false)
  assert.equal(scene.select('lamp-switch'),true)
  assert.equal(scene.select('lamp-switch'),false)
  assert.equal(plays,1); assert.equal(scene.getSnapshot().startedAt,123)
  const restored=createAwakening(get); restored.attachAudio({play:()=>plays++,stop:()=>{}})
  assert.equal(restored.getSnapshot().startedAt,null)
  assert.equal(restored.select('lamp-switch'),false); assert.equal(plays,1)
})
test('mute сохраняется и останавливает звук', () => {
  const {get}=fixture(); const scene=createAwakening(get); let stops=0,plays=0
  scene.attachAudio({play:()=>plays++,stop:()=>stops++})
  scene.toggleSound(); scene.select('lamp-switch')
  assert.equal(stops,1); assert.equal(plays,0)
  assert.equal(createAwakening(get).getSnapshot().progress.soundEnabled,false)
})
test('сбои хранения и звука не отменяют сессию', () => {
  const fail=()=>{throw Error('denied')}; const scene=createAwakening(fail)
  scene.attachAudio({play:fail,stop:fail}); scene.select('lamp-switch'); scene.toggleSound()
  assert.deepEqual(scene.getSnapshot().progress.foundSecrets,['lamp-switch'])
  assert.match(scene.getSnapshot().status,/не сохраниться/)
})
test('повреждённая и будущая запись не затираются при монтировании', () => {
  for(const raw of ['{','{"version":99}']) {
    const {get,data}=fixture(raw); const scene=createAwakening(get)
    assert.match(scene.getSnapshot().status,/не удалось/)
    assert.equal(data.get(greetingKey),raw)
    scene.select('lamp-switch'); assert.notEqual(data.get(greetingKey),raw)
  }
})
