import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TapGesture, KeyboardInput, clamp, limits, nearestDetail } from './input.ts'

test('короткое нажатие: границы времени и смещения', () => {
  const tap = new TapGesture()
  tap.begin(1, 0, 0, 0, 'a')
  assert.equal(tap.end(1, 6, 0, 350, 'a', true), 'a')
  tap.begin(1, 0, 0, 0, 'a')
  assert.equal(tap.end(1, 0, 0, 351, 'a', true), null)
  tap.begin(1, 0, 0, 0, 'a')
  assert.equal(tap.end(1, 6.01, 0, 100, 'a', true), null)
})
test('перетаскивание с возвратом и смена цели не выбирают деталь', () => {
  const tap = new TapGesture()
  tap.begin(1, 0, 0, 0, 'a'); tap.move(1, 10, 0)
  assert.equal(tap.end(1, 0, 0, 100, 'a', true), null)
  tap.begin(1, 0, 0, 0, 'a')
  assert.equal(tap.end(1, 0, 0, 100, 'b', true), null)
})
test('отмена, второй палец и отпускание снаружи; следующий жест работает', () => {
  const tap = new TapGesture()
  tap.begin(1, 0, 0, 0, 'a'); tap.cancel()
  assert.equal(tap.end(1, 0, 0, 100, 'a', true), null)
  tap.begin(1, 0, 0, 0, 'a'); tap.begin(2, 0, 0, 10, 'a')
  assert.equal(tap.end(1, 0, 0, 100, 'a', true), null)
  tap.begin(1, 0, 0, 0, 'a')
  assert.equal(tap.end(1, 0, 0, 100, 'a', false), null)
  tap.begin(1, 0, 0, 0, 'a')
  assert.equal(tap.end(1, 0, 0, 100, 'a', true), 'a')
})
test('ближайшая геометрия блокирует скрытую деталь и расширенную цель', () => {
  assert.equal(nearestDetail([{ distance: 4, detail: 'a' }, { distance: 2, detail: null }]), null)
  assert.equal(nearestDetail([{ distance: 2, detail: 'a' }, { distance: 4, detail: null }]), 'a')
  assert.equal(nearestDetail([]), null)
})
test('клавиатура: направления, пределы, сброс и независимость от повтора', () => {
  const keys = new KeyboardInput()
  keys.press('ArrowLeft'); keys.press('ArrowLeft'); keys.press('ArrowUp'); keys.press('+')
  assert.equal(keys.held.size, 3)
  const step = keys.step(1 / 60)
  assert.ok(step.azimuth > 0 && step.polar < 0 && step.zoom > 1)
  assert.equal(clamp(limits.minPolar - 10, limits.minPolar, limits.maxPolar), limits.minPolar)
  assert.equal(clamp(limits.maxZoom + 10, limits.minZoom, limits.maxZoom), limits.maxZoom)
  keys.release('ArrowLeft'); assert.equal(keys.step(0.01).azimuth, 0)
  keys.clear(); assert.deepEqual(keys.step(0.01), { azimuth: 0, polar: 0, zoom: 1 })
  keys.press('Tab'); assert.equal(keys.held.size, 0)
})
