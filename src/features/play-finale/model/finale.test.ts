import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFinale, duration, visualAt } from './finale.ts'

test('повторный запуск, завершение и возврат идемпотентны', () => {
  const f = createFinale(); assert.equal(f.reset(), true)
  assert.equal(f.start(false), true); assert.equal(f.start(false), false)
  f.tick(0); f.tick(duration); assert.equal(f.getSnapshot().mode, 'festive')
  const result = f.visual.current; f.skip(); f.tick(99_000); assert.equal(f.visual.current, result)
  assert.equal(f.start(false), false); assert.equal(f.reset(), true); assert.equal(f.visual.current.active, false)
  assert.equal(f.start(false), true); assert.equal(f.getSnapshot().run, 4)
})
test('пропуск каждой фазы совпадает с естественным результатом и не откатывается', () => {
  for (const time of [0, 1000, 3000, 6000, 9000, 11000]) {
    const f = createFinale(); f.start(false); f.tick(0); f.tick(time); f.skip(); f.tick(time + 1)
    assert.deepEqual(f.visual.current, visualAt(duration)); assert.equal(f.getSnapshot().mode, 'festive')
  }
})
test('скрытая вкладка не увеличивает время, возврат не даёт большого delta', () => {
  const f = createFinale(); f.start(false); f.tick(0); f.tick(2000); f.setHidden(true); f.tick(20_000)
  assert.equal(f.visual.current.elapsed, 2000); f.setHidden(false); f.tick(40_000); assert.equal(f.visual.current.elapsed, 2000)
  f.tick(41_000); assert.equal(f.visual.current.elapsed, 3000)
})
test('сокращённый вариант и изменение настройки достигают того же результата', () => {
  const f = createFinale(); f.start(true); f.tick(0); f.tick(199); assert.equal(f.getSnapshot().mode, 'playing'); f.tick(200)
  assert.deepEqual({ ...f.visual.current, reduced: false }, visualAt(duration))
  f.reset(); f.start(false); f.tick(0); f.tick(3000); f.setReduced(false); assert.equal(f.getSnapshot().mode, 'playing')
  f.setReduced(true); assert.equal(f.getSnapshot().mode, 'festive'); assert.equal(f.visual.current.reduced, true)
})
test('фазы, источник и итог всех каналов определены одной шкалой', () => {
  const start = visualAt(0); assert.equal(start.wave, 0); assert.equal(start.decorations, 0); assert.equal(start.islands, 0)
  assert.ok(visualAt(1200).dim < 0.5); assert.equal(visualAt(5200).wave, 1)
  const end = visualAt(duration); for (const key of ['dim', 'wave', 'decorations', 'star', 'islands', 'camera'] as const) assert.equal(end[key], 1)
  const f = createFinale(); f.start(false, [1, 2, 3]); f.skip(); assert.deepEqual(f.visual.current.source, [1, 2, 3])
})

test('камера достигает общего ракурса до волны и остаётся на нём', () => {
  assert.equal(visualAt(0).camera, 0)
  const moving = visualAt(1400)
  assert.ok(moving.camera > 0 && moving.camera < 1)
  assert.equal(moving.wave, 0); assert.equal(moving.decorations, 0)
  assert.equal(visualAt(2800).camera, 1); assert.equal(visualAt(2800).wave, 0)
  for (const time of [3200, 5200, 8000, duration]) assert.equal(visualAt(time).camera, 1)
})


test('подготовка последней реакции, пауза, пропуск, восстановление и повтор с новым токеном', () => {
  const f = createFinale(), source: [number,number,number] = [1,2,3]
  f.start(false, source, 1800)
  const run = f.getSnapshot().run
  f.tick(0,run);f.tick(900,run)
  assert.equal(f.visual.current.preparation,900)
  assert.equal(f.visual.current.active,false)
  f.setHidden(true);f.tick(100000,run);f.setHidden(false);f.tick(100001,run)
  assert.equal(f.visual.current.preparation,900)
  f.tick(100901,run);assert.equal(f.visual.current.elapsed,0)
  f.tick(112901,run);assert.equal(f.getSnapshot().mode,'festive')
  assert.deepEqual(f.visual.current,visualAt(duration,false,source))
  assert.equal(f.replay(false),true);assert.equal(f.replay(false),false)
  const replay=f.getSnapshot().run
  f.tick(200000,run);f.skip(run);f.setReduced(true,run)
  assert.equal(f.getSnapshot().mode,'playing')
  assert.equal(f.reset(),false)
  f.skip(replay);assert.equal(f.getSnapshot().mode,'festive')
  f.reset();assert.equal(f.restore(source),true)
  assert.deepEqual(f.visual.current,visualAt(duration,false,source))
  assert.equal(f.getSnapshot().mode,'festive')
  f.reset();f.start(false,source,1800);f.skip()
  assert.deepEqual(f.visual.current,visualAt(duration,false,source))
})

test('смена настройки в подготовке и callback старого прохождения после reset',()=>{
  const f=createFinale(), p:[number,number,number]=[5,1,2]
  f.start(false,p,2100)
  const old=f.getSnapshot().run
  f.tick(0,old);f.tick(400,old);f.setReduced(true,old)
  assert.deepEqual(f.visual.current,visualAt(duration,true,p))
  f.reset();f.start(false,p,2100)
  const run=f.getSnapshot().run
  f.skip(old);f.setReduced(true,old);f.tick(100000,old)
  assert.equal(f.getSnapshot().mode,'playing')
  assert.equal(f.visual.current.preparation,0)
  f.skip(run);assert.equal(f.getSnapshot().mode,'festive')
})

test('звуковые фазы привязаны к подготовке, шкале звезды, пропуску и reduced',()=>{
  const f=createFinale()
  f.start(false,[0,0,0],1000);f.tick(0)
  assert.equal(f.audioCue().phase,'preparing')
  f.tick(1000);assert.deepEqual(f.audioCue(),{phase:'score',elapsedMs:0})
  f.tick(8999);assert.equal(f.audioCue().phase,'score')
  f.tick(9000);assert.equal(f.audioCue().phase,'chime')
  f.tick(11500);assert.equal(f.audioCue().phase,'after')
  f.skip();assert.equal(f.audioCue().phase,'quiet')
  f.replay(true);assert.equal(f.audioCue().phase,'quiet')
})
