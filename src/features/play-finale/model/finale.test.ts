import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFinale, duration, visualAt } from './finale.ts'

test('повторный запуск, завершение и возврат идемпотентны', () => {
  const f = createFinale(); assert.equal(f.reset(), false)
  assert.equal(f.start(false), true); assert.equal(f.start(false), false)
  f.tick(0); f.tick(duration); assert.equal(f.getSnapshot().mode, 'festive')
  const result = f.visual.current; f.skip(); f.tick(99_000); assert.equal(f.visual.current, result)
  assert.equal(f.start(false), false); assert.equal(f.reset(), true); assert.equal(f.visual.current.active, false)
  assert.equal(f.start(false), true); assert.equal(f.getSnapshot().run, 2)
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
