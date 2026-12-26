import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guardedEffect, guardedEffectBank } from './guard.ts'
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

test('банк маршрутизирует только готовый звук нужного ID; stop/dispose действуют на все порты',()=>{
  let ready=false
  const calls:string[]=[]
  const port=(id:string)=>({ready:()=>id==='lamp-switch'||ready,play:()=>calls.push(id),stop:()=>calls.push('stop:'+id),unload:()=>calls.push('unload:'+id)})
  const bank=guardedEffectBank<'lamp-switch'|'woodpile'|'mitten'>({'lamp-switch':port('lamp-switch'),woodpile:port('woodpile')})
  bank.play('woodpile');bank.play('mitten')
  assert.deepEqual(calls,[])
  ready=true
  assert.deepEqual(calls,[])
  bank.play('woodpile');bank.play('lamp-switch')
  bank.stop();bank.dispose();bank.dispose()
  bank.play('lamp-switch')
  assert.deepEqual(calls,['woodpile','lamp-switch','stop:lamp-switch','stop:woodpile','unload:lamp-switch','unload:woodpile'])
})
