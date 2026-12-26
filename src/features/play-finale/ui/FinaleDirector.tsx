import { useEffect, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Spherical, Vector3 } from 'three'
import type { SceneCameraPort, CameraPose, FinaleView } from '../../../shared/lib/scene-camera'
import { finaleCameraPose } from '../model/camera'
import type { Finale } from '../model/finale'

export function FinaleDirector({ finale, port, origin, view }: { view?:FinaleView;finale: Finale; port: RefObject<SceneCameraPort | null>; origin: RefObject<CameraPose | null> }) {
  const { invalidate, size } = useThree()
  const applied = useRef(-1)
  useEffect(() => {
    const visibility = () => { finale.setHidden(document.hidden); if (!document.hidden) invalidate() }
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const reduced = () => { finale.setReduced(query.matches); invalidate() }
    visibility()
    document.addEventListener('visibilitychange', visibility); query.addEventListener('change', reduced)
    const unsubscribe = finale.subscribe(() => invalidate())
    return () => { unsubscribe(); document.removeEventListener('visibilitychange', visibility); query.removeEventListener('change', reduced) }
  }, [finale, invalidate])
  useEffect(() => { invalidate() }, [size, invalidate])
  useFrame(() => {
    const state = finale.getSnapshot(), control = port.current, start = origin.current
    if (!control || !start || state.mode === 'exploring') return
    finale.tick(performance.now(), state.run)
    const next = finale.getSnapshot(), visual = finale.visual.current
    if (next.mode === 'playing' || applied.current !== next.run) {
      if (next.mode === 'festive') control.lock(true)
      if(view){control.apply(finaleCameraPose(start,view,visual.reduced?1:visual.camera,size.width,size.height))}else{
      const a = new Spherical().setFromVector3(new Vector3(...start.position).sub(new Vector3(...start.target)))
      const b = new Spherical().setFromVector3(new Vector3(11, 10, 14).sub(new Vector3(...start.target)))
      const t = visual.reduced ? 1 : visual.camera
      const angle = Math.atan2(Math.sin(b.theta - a.theta), Math.cos(b.theta - a.theta))
      const position = new Vector3().setFromSpherical(new Spherical(a.radius + (b.radius - a.radius) * t, a.phi + (b.phi - a.phi) * t, a.theta + angle * t)).add(new Vector3(...start.target))
      control.apply({ position: position.toArray(), target: start.target, zoom: start.zoom + (0.62 - start.zoom) * t })
      }
      if (next.mode === 'festive') { applied.current = next.run; control.lock(false) }
    }
    if (next.mode === 'playing' && !document.hidden) invalidate()
  }, -3)
  return null
}
