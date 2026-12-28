import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRenderQuality } from './render-quality.ts'
test('Качество не снижается на demand idle или короткой просадке', () => {
  const quality=createRenderQuality()
  for(let i=0;i<80;i++)assert.equal(quality.sample({active:false,dt:50,cpu:30,dpr:2}),null)
  for(let i=0;i<8;i++)assert.equal(quality.sample({active:true,dt:40,cpu:25,dpr:2}),null)
  assert.equal(quality.sample({active:false,dt:40,cpu:25,dpr:2}),null)
  for(let i=0;i<80;i++)assert.equal(quality.sample({active:true,dt:16,cpu:6,dpr:2}),null)
})
test('Устойчивые тяжёлые кадры уменьшают DPR по шагам не ниже 1', () => {
  const quality=createRenderQuality()
  const run=(dpr:number)=>{for(let i=0;i<50;i++){const next=quality.sample({active:true,dt:40,cpu:25,dpr});if(next!==null)return next}return null}
  assert.equal(run(2),1.5)
  assert.equal(run(1.5),1)
  assert.equal(run(1),null)
})
test('Низкая частота без дорогого рендера не меняет DPR', () => {
  const quality=createRenderQuality()
  for(let i=0;i<80;i++)assert.equal(quality.sample({active:true,dt:40,cpu:4,dpr:2}),null)
})
