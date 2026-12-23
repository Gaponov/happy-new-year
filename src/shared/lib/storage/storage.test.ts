import { test } from 'node:test'
import assert from 'node:assert/strict'
import { greetingKey, readStorage, writeStorage } from './index.ts'
test('адаптер затрагивает только указанный ключ', () => {
  const data = new Map([['other','kept']])
  const get = () => ({ getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } })
  assert.deepEqual(readStorage(get, greetingKey), {value:null,failed:false})
  assert.equal(writeStorage(get, greetingKey, 'saved'), true)
  assert.equal(readStorage(get, greetingKey).value, 'saved'); assert.equal(data.get('other'), 'kept')
})
test('ошибки getter, чтения и записи безопасны', () => {
  const fail = () => { throw Error('denied') }
  for (const get of [fail, () => ({getItem:fail,setItem:fail})]) {
    assert.equal(readStorage(get,greetingKey).failed,true)
    assert.equal(writeStorage(get,greetingKey,'x'),false)
  }
})
