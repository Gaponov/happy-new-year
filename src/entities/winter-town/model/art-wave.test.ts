import test from 'node:test'
import assert from 'node:assert/strict'
import { artWavePools, waveTree } from './art-wave.ts'
import { artSecretBindings, artSecretPosition } from './art-layout.ts'

test('семь фактических привязок — начало волны; последняя точка у ёлки',()=>{
  for(const {id} of artSecretBindings){
    const source=artSecretPosition(id), pools=artWavePools(source)
    assert.deepEqual(pools[0].position,source,id)
    assert.equal(pools[0].threshold,0)
    assert.deepEqual(pools.at(-1)!.position,waveTree)
    assert.equal(pools.at(-1)!.threshold,Math.max(...pools.map(p=>p.threshold)))
    assert.ok(pools.every(p=>p.position.every(Number.isFinite)&&p.threshold>=0&&p.threshold<1))
  }
})

test('волна от флюгера спускается по домику смотрителя к передней дорожке',()=>{
  const pools=artWavePools(artSecretPosition('weathercock')).filter(p=>p.threshold<=.4)
  assert.ok(pools.some(p=>p.position[0]>3&&p.position[1]<.3&&p.position[2]>3))
  assert.ok(pools.every(p=>p.position[2]>=.8),'Волна возвращается к старому дому')
})
