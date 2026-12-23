import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guardedEffect } from './guard.ts'
test('нет очереди при загрузке/блокировке; ресурс освобождается единожды', () => {
  let ready=false, plays=0,stops=0,unloads=0
  const sound=guardedEffect({ready:()=>ready,play:()=>{plays++},stop:()=>{stops++},unload:()=>{unloads++}})
  sound.play(); ready=true; assert.equal(plays,0)
  sound.play(); assert.equal(plays,1)
  sound.stop(); assert.equal(stops,1)
  sound.dispose(); sound.dispose(); sound.play(); assert.equal(unloads,1); assert.equal(plays,1)
})
test('ошибка звука безопасна',()=>{
  const sound=guardedEffect({ready:()=>true,play:()=>{throw Error('blocked')},stop:()=>{},unload:()=>{}})
  assert.doesNotThrow(()=>sound.play())
})
