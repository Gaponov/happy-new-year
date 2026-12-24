import test from 'node:test'
import assert from 'node:assert/strict'
import { awakeningLevel, createAtmosphereClock } from './art-runtime.ts'

test('пробуждение: последовательность, готовое восстановление и короткий reduced-motion',()=>{
  assert.equal(awakeningLevel(false,0,5000,0,false),0)
  assert.equal(awakeningLevel(true,null,5000,4,false),1)
  assert.ok(awakeningLevel(true,1000,1300,0,false)>awakeningLevel(true,1000,1300,3,false))
  assert.equal(awakeningLevel(true,1000,2700,4,false),1)
  assert.equal(awakeningLevel(true,1000,1180,4,true),1)
})
test('атмосфера не накапливает скрытое время; пауза и уменьшение движения не дают скачка',()=>{
  const clock=createAtmosphereClock()
  assert.equal(clock.tick(100,false),0)
  assert.equal(clock.tick(200,false),100)
  clock.resetFrame()
  assert.equal(clock.tick(20_000,false),100)
  assert.equal(clock.tick(20_100,false),200)
  assert.equal(clock.tick(20_200,true),200)
  assert.equal(clock.tick(21_000,true),200)
  assert.equal(clock.tick(21_100,false),300)
})
