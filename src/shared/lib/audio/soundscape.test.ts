import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSoundscapeModel, type SoundscapeState } from './soundscape.ts'

const initial: SoundscapeState = {enabled:true,unlocked:true,visible:true,sceneReady:true,mode:'exploring',run:0,phase:'quiet',elapsedMs:0}
const playing=(phase:SoundscapeState['phase'],elapsedMs:number,run=1):SoundscapeState=>({...initial,mode:'playing',run,phase,elapsedMs})

test('фон требует разрешённый жест, готовность сцены и видимость',()=>{
 const m=createSoundscapeModel()
 for(const key of ['enabled','unlocked','visible','sceneReady'] as const) {
  const intent=m.update({...initial,[key]:false})
  assert.equal(intent.audible,false);assert.equal(intent.clearEvents,true)
  assert.equal(intent.pause,key==='visible')
 }
 assert.equal(m.update(initial).audible,true)
 assert.equal(m.update(initial).music,'background')
})
test('подготовка сохраняет фон, финальный фрагмент и перезвон привязаны к шкале',()=>{
 const m=createSoundscapeModel();m.update(initial)
 assert.equal(m.update(playing('preparing',0)).music,'background')
 assert.equal(m.update(playing('score',0)).music,'finale')
 assert.equal(m.update(playing('score',5200)).offsetSeconds,5.2)
 assert.equal(m.update(playing('chime',8010)).chime,true)
 assert.equal(m.update(playing('chime',8020)).chime,false)
 assert.equal(m.update(playing('after',10500)).chime,false)
 const done=m.update({...initial,mode:'festive',run:1});assert.equal(done.music,'background');assert.equal(done.clearEvents,true)
})
test('пропуск, reduced и восстановление не догоняют перезвон; повтор — новый run',()=>{
 const m=createSoundscapeModel()
 assert.equal(m.update({...initial,mode:'festive',run:1}).chime,false)
 m.update(playing('score',0,2));assert.equal(m.update({...initial,mode:'festive',run:2}).chime,false)
 assert.equal(m.update(playing('quiet',12000,3)).music,'background')
 assert.equal(m.update({...initial,mode:'festive',run:3}).chime,false)
 m.update(playing('score',0,4));assert.equal(m.update(playing('chime',8000,4)).chime,true)
})
test('mute, hidden, поздний unlock и скачок через фазу не ставят звон в очередь',()=>{
 for(const key of ['enabled','unlocked','visible','sceneReady'] as const) {
  const m=createSoundscapeModel();m.update(playing('score',0))
  assert.equal(m.update({...playing('chime',8001),[key]:false}).chime,false)
  const next=m.update(playing('chime',8100));assert.equal(next.chime,false);assert.equal(next.offsetSeconds,8.1)
 }
 const m=createSoundscapeModel();m.update(playing('score',0))
 assert.equal(m.update(playing('chime',9600)).chime,false)
 assert.equal(m.update(playing('after',10500)).chime,false)
})
test('пауза и снятие mute до фазы разрешают новый звон; при старте сохраняется звук находки',()=>{
 const m=createSoundscapeModel();m.update(initial)
 assert.equal(m.update(playing('preparing',0)).clearEvents,false)
 m.update({...playing('score',3000),visible:false})
 m.update(playing('score',3000))
 assert.equal(m.update(playing('chime',8000)).chime,true)
 assert.equal(m.update({...initial,run:2}).clearEvents,true)
})
