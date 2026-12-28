import test from 'node:test'
import assert from 'node:assert/strict'
import { Euler, Object3D, Vector3 } from 'three'
import { artLayout, artAnchors, artSecretBindings, artSecretPosition, type ArtLayout, type ArtObjectId } from './art-layout.ts'
import { secrets, type Point } from './layout.ts'
import { secretIds, isSecretId } from '../../../shared/config/secrets/index.ts'

test('семь прежних SecretId сохраняются, каждая привязка существует', () => {
  assert.equal(secretIds.length, 7)
  assert.equal(new Set(secretIds).size, 7)
  assert.deepEqual(artSecretBindings.map(x => x.id).sort(), [...secretIds].sort())
  assert.deepEqual(secrets.map(x => x.id).sort(), [...secretIds].sort())
  assert.equal(new Set(secrets.map(x => x.name)).size, 7)
  assert.ok(secrets.every(x => x.name.trim().length > 0 && isSecretId(x.id)))
  assert.equal(isSecretId('unknown'), false)
  assert.equal(isSecretId(null), false)
  for (const binding of artSecretBindings) assert.ok((artAnchors[binding.parent] as Record<string, Point>)[binding.anchor])
})
test('детали следуют переносу, повороту и масштабу родителя как реальная иерархия Three.js', () => {
  for (const parent of Object.keys(artLayout) as ArtObjectId[]) {
    const layout: ArtLayout = { ...artLayout, [parent]: { position: [8, 2, -5], rotation: 1.13, scale: [.73, 1.15, .86] } }
    for (const binding of artSecretBindings.filter(x => x.parent === parent)) {
      const object = new Object3D(); object.position.fromArray(layout[parent].position); object.scale.fromArray(layout[parent].scale)
      object.setRotationFromEuler(new Euler(0, layout[parent].rotation, 0)); object.updateMatrixWorld(true)
      const local = (artAnchors[parent] as Record<string, Point>)[binding.anchor]
      const expected = object.localToWorld(new Vector3(...local))
      assert.ok(expected.distanceTo(new Vector3(...artSecretPosition(binding.id, layout))) < 1e-10, `${binding.id} потерял родителя`)
      for (const other of artSecretBindings.filter(x => x.parent !== parent)) assert.deepEqual(artSecretPosition(other.id, layout), artSecretPosition(other.id))
    }
  }
})

test('флюгер закреплён на домике смотрителя, а не на первом доме', () => {
  assert.deepEqual(artSecretBindings.find(b => b.id === 'weathercock'), { id: 'weathercock', parent: 'keeper', anchor: 'weathercock' })
  assert.ok(!('weathercock' in artAnchors['first-house']))
})
