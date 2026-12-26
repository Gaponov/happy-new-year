import { createReactionLevels, reactionLevel, spiralBulbLevel, echoLevel } from "./art-runtime.ts"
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

test('локальные уровни независимы, восстановление и reduced motion сразу дают конечный результат',()=>{
  const levels=createReactionLevels()
  levels.woodpile.current=reactionLevel('woodpile',true,100,850,false)
  levels['bakery-bell'].current=reactionLevel('bakery-bell',true,700,850,false)
  assert.equal(levels.woodpile.current,.5)
  assert.ok(levels['bakery-bell'].current>0 && levels['bakery-bell'].current<.2)
  assert.equal(reactionLevel('mitten',false,100,850,false),0)
  assert.equal(reactionLevel('woodpile',true,undefined,850,false),1)
  assert.equal(reactionLevel('mitten',true,700,850,true),1)
  assert.equal(reactionLevel('mitten',true,700,4000,false),1)
})

test('спираль зажигается снизу вверх и достигает полного результата',()=>{
  assert.equal(spiralBulbLevel(0,0),0)
  assert.equal(spiralBulbLevel(.5,0),1)
  assert.equal(spiralBulbLevel(.5,63),0)
  for(let i=0;i<64;i++)assert.equal(spiralBulbLevel(1,i),1)
})
test('праздничный отклик конечен, reduced motion не меняет позу',()=>{
  assert.equal(echoLevel(100,100,false),0)
  assert.notEqual(echoLevel(100,250,false),0)
  assert.equal(echoLevel(100,1100,false),0)
  assert.equal(echoLevel(100,250,true),0)
})
