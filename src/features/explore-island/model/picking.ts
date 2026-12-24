import { Mesh, type Camera, type Object3D, type Raycaster, type Vector2 } from 'three'
import { nearestDetail } from './input.ts'

/** Непрозрачные меши без secretId тоже участвуют в проверке перекрытия. */
export function pickDetail(raycaster: Raycaster, point: Vector2, camera: Camera, scene: Object3D) {
  scene.updateMatrixWorld(true)
  camera.updateMatrixWorld(true)
  raycaster.setFromCamera(point, camera)
  const hits = raycaster.intersectObjects(scene.children, true).filter(hit => {
    if (!(hit.object instanceof Mesh)) return false
    let object: Object3D | null = hit.object
    while (object) { if (!object.visible || object.userData.pickThrough === true) return false; object = object.parent }
    return true
  }).map(hit => {
    let object: Object3D | null = hit.object
    let detail: string | null = null
    while (object) {
      if (object.userData.secretId) { detail = object.userData.secretId; break }
      object = object.parent
    }
    return { distance: hit.distance, detail }
  })
  return nearestDetail(hits)
}
