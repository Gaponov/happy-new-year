import { test } from 'node:test'
import assert from 'node:assert/strict'
import { secretIds, type SecretId } from '../../../shared/config/secrets/index.ts'
import { createHintClock, hintAvailable, hintRemaining, nextHint, requestHint, updateHintClock, type HintInput } from './clock.ts'

const input = (overrides: Partial<HintInput> = {}): HintInput => ({
  found: [], candidates: secretIds, generation: 0, exploring: true, visible: true, ...overrides,
})

test('подсказка появляется ровно на пороге, но раскрывается только по запросу', () => {
  let clock = createHintClock(input(), 0)
  clock = updateHintClock(clock, input(), 29_999)
  assert.equal(hintAvailable(clock), false)
  assert.equal(hintRemaining(clock), 1)
  assert.equal(requestHint(clock), clock)
  clock = updateHintClock(clock, input(), 30_000)
  assert.equal(hintAvailable(clock), true)
  assert.equal(clock.opened, null)
  clock = requestHint(clock)
  assert.equal(clock.opened, 'lamp-switch')
  assert.equal(requestHint(clock), clock)
  assert.equal(hintRemaining(clock), 0)
})

test('видимые интервалы суммируются; скрытая вкладка, обратный отсчёт часов и повторные запросы не дают скачка', () => {
  let clock = createHintClock(input(), 100)
  clock = updateHintClock(clock, input({visible:false}), 10_100)
  assert.equal(hintRemaining(clock), 20_000)
  clock = updateHintClock(clock, input(), 100_100)
  clock = updateHintClock(clock, input(), 99_100)
  clock = updateHintClock(clock, input(), 120_099)
  assert.equal(hintAvailable(clock), false)
  clock = updateHintClock(clock, input(), 120_100)
  assert.equal(hintAvailable(clock), true)
})

test('произвольная новая находка сбрасывает таймер и открытый ориентир, повтор не сбрасывает', () => {
  const partial: SecretId[] = ['mitten']
  let clock = requestHint(updateHintClock(createHintClock(input(),0), input(),30_000))
  clock = updateHintClock(clock, input({found:partial}), 31_000)
  assert.equal(clock.elapsed,0)
  assert.equal(clock.opened,null)
  clock = updateHintClock(clock, input({found:[...partial]}),60_999)
  assert.equal(hintRemaining(clock),1)
  clock = requestHint(updateHintClock(clock,input({found:partial}),61_000))
  assert.equal(clock.opened,'lamp-switch')
  clock = updateHintClock(clock,input({found:['mitten','lamp-switch']}),61_001)
  assert.equal(clock.opened,null)
  assert.equal(clock.candidate,'woodpile')
  assert.equal(hintRemaining(clock),30_000)
})

test('выбор в порядке реестра пропускает найденные, полное сохранение отключает поиск', () => {
  assert.equal(nextHint(secretIds,['lamp-switch','woodpile','mitten']),'bakery-bell')
  assert.equal(nextHint(secretIds,[...secretIds]),null)
  const clock = updateHintClock(createHintClock(input(),0), input({found:secretIds}),100_000)
  assert.equal(hintAvailable(clock),false)
  assert.equal(requestHint(clock).opened,null)
})

test('приостановка режима, сброс поколения даже с пустым прогрессом и частичное восстановление', () => {
  let clock = createHintClock(input({found:['lamp-switch']}), 0)
  clock = updateHintClock(clock,input({found:['lamp-switch'], exploring:false}),12_000)
  assert.equal(hintAvailable(clock),false)
  clock = updateHintClock(clock,input({found:['lamp-switch']}),100_000)
  clock = requestHint(updateHintClock(clock,input({found:['lamp-switch']}),118_000))
  assert.equal(clock.opened,'woodpile')
  clock = updateHintClock(clock,input({found:['lamp-switch'],exploring:false}),118_001)
  assert.equal(clock.opened,null)
  clock = updateHintClock(clock,input({generation:1}),118_002)
  assert.equal(clock.elapsed,0)
  clock = updateHintClock(clock,input({generation:1}),148_002)
  assert.equal(hintAvailable(clock),true)
  clock = updateHintClock(clock,input({generation:2}),148_003)
  assert.equal(hintAvailable(clock),false)
})
