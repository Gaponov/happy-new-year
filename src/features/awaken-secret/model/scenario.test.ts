import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAwakening } from './scenario.ts'
import { initialProgress, encodeProgress, lastFoundSecret } from '../../../entities/greeting-progress/index.ts'
import { secretIds, type SecretId } from '../../../shared/config/secrets/index.ts'
import { greetingKey } from '../../../shared/lib/storage/index.ts'

function fixture(raw: string | null = null) {
  const data = new Map<string,string>(raw === null ? [] : [[greetingKey,raw]])
  let writes = 0
  return { data, writes: () => writes, get: () => ({
    getItem: (key:string) => data.get(key) ?? null,
    setItem: (key:string,value:string) => { data.set(key,value); writes++ },
  }) }
}

test('запись до звука и подписчиков; быстрые уникальные находки сохраняют независимые отметки и порядок', () => {
  const {data,get,writes} = fixture()
  let time = 100
  const scene = createAwakening(get, () => time)
  const plays: SecretId[] = []
  const observed: number[] = []
  const atPlayback: { persisted: SecretId[]; inMemory: readonly SecretId[] }[] = []
  const order = [...secretIds].reverse()
  scene.attachAudio({
    play: id => {
      plays.push(id)
      atPlayback.push({
        persisted: JSON.parse(data.get(greetingKey)!).foundSecrets,
        inMemory: scene.getSnapshot().progress.foundSecrets,
      })
    },
    stop: () => {},
  })
  const unsubscribe = scene.subscribe(() => {
    const {progress,startedAtBySecret} = scene.getSnapshot()
    observed.push(progress.foundSecrets.length)
    assert.deepEqual(JSON.parse(data.get(greetingKey)!).foundSecrets, progress.foundSecrets)
    assert.equal(startedAtBySecret[progress.foundSecrets.at(-1)!], time)
  })
  for (const [i,id] of order.entries()) {
    time = 100 + i
    const before = scene.getSnapshot()
    const result = scene.select(id)
    assert.ok(result.discovered)
    assert.equal(result.id,id)
    assert.equal(result.becameLast,i===6)
    assert.deepEqual(before.progress.foundSecrets,order.slice(0,i))
    assert.equal(scene.getSnapshot().progress.finaleCompleted,false)
    const snapshot = scene.getSnapshot()
    assert.equal(scene.select(id).discovered,false)
    assert.equal(scene.getSnapshot(),snapshot)
  }
  unsubscribe()
  assert.equal(scene.select('unknown').discovered,false)
  assert.deepEqual(Object.entries(scene.getSnapshot().startedAtBySecret),order.map((id,i)=>[id,100+i]))
  assert.deepEqual(plays, order)
  assert.deepEqual(atPlayback, order.map((_,i)=>({persisted:order.slice(0,i+1),inMemory:order.slice(0,i+1)})))
  assert.deepEqual(observed, [1,2,3,4,5,6,7])
  assert.equal(writes(),7)
  const restored = createAwakening(get)
  assert.equal(restored.getSnapshot().progress.finaleCompleted,true)
  assert.deepEqual(restored.getSnapshot().startedAtBySecret,{})
  assert.equal(lastFoundSecret(restored.getSnapshot().progress),order.at(-1))
  assert.equal(JSON.parse(data.get(greetingKey)!).finaleCompleted,true)
  restored.attachAudio({play:id=>plays.push(id),stop:()=>{}})
  assert.equal(restored.select(order[0]).discovered,false)
  assert.deepEqual(plays,order)
  assert.equal(writes(),8)
})

test('частичное восстановление v2 и миграция v1 не создают событие и не перезаписывают запись до изменения', () => {
  const partial = { foundSecrets:['mitten','woodpile'] as const, soundEnabled:false, finaleCompleted:false }
  for(const [raw,expected] of [
    [encodeProgress(partial),partial],
    [JSON.stringify({version:1,foundSecrets:['lamp-switch','woodpile'],soundEnabled:false}),{...initialProgress(),foundSecrets:['lamp-switch'],soundEnabled:false}],
  ] as const) {
    const {get,data,writes} = fixture(raw)
    const scene = createAwakening(get)
    let plays = 0
    scene.attachAudio({play:()=>plays++,stop:()=>{}})
    assert.deepEqual(scene.getSnapshot().progress,expected)
    assert.deepEqual(scene.getSnapshot().startedAtBySecret,{})
    assert.equal(data.get(greetingKey),raw)
    assert.equal(writes(),0)
    assert.equal(scene.select(expected.foundSecrets[0]).discovered,false)
    scene.toggleSound()
    assert.equal(plays,0)
    assert.equal(JSON.parse(data.get(greetingKey)!).version,2)
  }
})

test('сохранённый законченный финал не перезаписывается при восстановлении', () => {
  const raw = encodeProgress({ foundSecrets:secretIds, soundEnabled:true, finaleCompleted:true })
  const {get,writes} = fixture(raw)
  const scene = createAwakening(get)
  assert.equal(scene.getSnapshot().progress.finaleCompleted,true)
  assert.deepEqual(scene.getSnapshot().startedAtBySecret,{})
  assert.equal(scene.finish(),false)
  assert.equal(writes(),0)
})

test('finish только после последней находки, запись один раз, сброс отменяет отметки и не меняет чужой ключ', () => {
  const {get,data,writes} = fixture()
  data.set('other-site','untouched')
  const scene = createAwakening(get,()=>123)
  let stops = 0, plays = 0
  scene.attachAudio({play:()=>plays++,stop:()=>stops++})
  assert.equal(scene.finish(),false)
  scene.toggleSound()
  for (const id of secretIds) scene.select(id)
  const before = writes()
  assert.equal(scene.finish(),true)
  assert.equal(scene.finish(),false)
  assert.equal(writes(),before+1)
  assert.deepEqual(scene.getSnapshot().startedAtBySecret,{})
  assert.equal(JSON.parse(data.get(greetingKey)!).finaleCompleted,true)
  assert.equal(plays,0)
  const generation = scene.getSnapshot().generation
  scene.reset()
  assert.deepEqual(scene.getSnapshot().progress,{...initialProgress(),soundEnabled:false})
  assert.deepEqual(scene.getSnapshot().startedAtBySecret,{})
  assert.equal(scene.getSnapshot().generation,generation+1)
  assert.equal(stops,2)
  assert.equal(data.get('other-site'),'untouched')
  assert.deepEqual(createAwakening(get).getSnapshot().progress,scene.getSnapshot().progress)
  scene.toggleSound()
  assert.ok(scene.select('lamp-switch').discovered)
  assert.equal(plays,1)
})

test('mute сохраняется и останавливает звук; включение не воспроизводит прошлую находку', () => {
  const {get}=fixture(); const scene=createAwakening(get); let stops=0,plays=0
  scene.attachAudio({play:()=>plays++,stop:()=>stops++})
  scene.toggleSound(); scene.select('lamp-switch')
  assert.equal(stops,1); assert.equal(plays,0)
  assert.equal(createAwakening(get).getSnapshot().progress.soundEnabled,false)
  scene.toggleSound()
  assert.equal(plays,0)
  scene.select('mitten')
  assert.equal(plays,1)
})

test('сбои getter, getItem, setItem и звука не отменяют прохождение и сброс в памяти', () => {
  const fail=()=>{throw Error('denied')}
  for(const getStorage of [fail,()=>({getItem:fail,setItem:fail}),()=>({getItem:()=>null,setItem:fail})]) {
    const scene=createAwakening(getStorage)
    scene.attachAudio({play:fail,stop:fail})
    for(const id of secretIds) assert.ok(scene.select(id).discovered)
    assert.deepEqual(scene.getSnapshot().progress.foundSecrets,secretIds)
    assert.match(scene.getSnapshot().status,/не сохраниться/)
    assert.equal(scene.finish(),true)
    assert.equal(scene.getSnapshot().progress.finaleCompleted,true)
    scene.toggleSound()
    scene.reset()
    assert.deepEqual(scene.getSnapshot().progress,{...initialProgress(),soundEnabled:false})
    assert.match(scene.getSnapshot().status,/прежний прогресс/)
    assert.ok(scene.select('woodpile').discovered)
  }
})

test('ошибка записи при восстановлении прерванного финала не отменяет готовый результат', () => {
  const raw = encodeProgress({foundSecrets:secretIds,soundEnabled:false,finaleCompleted:false})
  const scene = createAwakening(()=>({getItem:()=>raw,setItem:()=>{throw Error('denied')}}))
  assert.equal(scene.getSnapshot().progress.finaleCompleted,true)
  assert.deepEqual(scene.getSnapshot().startedAtBySecret,{})
  assert.match(scene.getSnapshot().status,/не сохраниться/)
})

test('повреждённая и будущая запись не затираются при монтировании', () => {
  for(const raw of ['{','{"version":99}']) {
    const {get,data}=fixture(raw); const scene=createAwakening(get)
    assert.match(scene.getSnapshot().status,/не удалось/)
    assert.equal(data.get(greetingKey),raw)
    scene.select('lamp-switch'); assert.notEqual(data.get(greetingKey),raw)
  }
})

test('сбой записи при сбросе оставляет старую запись, но сбрасывает текущую сессию', () => {
  const {data,get} = fixture()
  let denied = false
  const getStorage = () => ({
    ...get(),
    setItem: (key:string,value:string) => {
      if(denied) throw Error('denied')
      get().setItem(key,value)
    },
  })
  const scene = createAwakening(getStorage)
  scene.toggleSound()
  scene.select('woodpile')
  const persisted = data.get(greetingKey)
  denied = true
  scene.reset()
  assert.deepEqual(scene.getSnapshot().progress,{...initialProgress(),soundEnabled:false})
  assert.match(scene.getSnapshot().status,/прежний прогресс/)
  assert.equal(data.get(greetingKey),persisted)
  assert.deepEqual(createAwakening(getStorage).getSnapshot().progress.foundSecrets,['woodpile'])
  denied = false
  scene.select('mitten')
  assert.equal(scene.getSnapshot().status,'')
  assert.deepEqual(createAwakening(getStorage).getSnapshot().progress.foundSecrets,['mitten'])
})

test('праздничный отклик меняет только временный токен; запись и звук не повторяются',()=>{
  const {get,writes}=fixture()
  let now=100,plays=0
  const scene=createAwakening(get,()=>now)
  scene.attachAudio({play:()=>plays++,stop:()=>{}})
  assert.equal(scene.repeat('mitten'),false)
  for(const id of secretIds)scene.select(id)
  scene.finish()
  const progress=scene.getSnapshot().progress,before=writes()
  assert.equal(scene.repeat('mitten'),true)
  now=200
  assert.equal(scene.repeat('woodpile'),true)
  assert.deepEqual(scene.getSnapshot().repeat,{id:'woodpile',startedAt:200,sequence:2})
  assert.equal(scene.getSnapshot().progress,progress)
  assert.equal(writes(),before)
  assert.equal(plays,7)
  assert.equal(createAwakening(get).getSnapshot().repeat,null)
  scene.settle()
  assert.equal(scene.getSnapshot().repeat,null)
  assert.deepEqual(scene.getSnapshot().startedAtBySecret,{})
  assert.equal(scene.getSnapshot().progress,progress)
  assert.equal(writes(),before)
  assert.equal(plays,7)
  scene.reset()
  assert.equal(scene.getSnapshot().repeat,null)
})
