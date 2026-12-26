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
