import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { OrthographicCamera, Vector2 } from 'three'
import { cameraKeys, clamp, KeyboardInput, limits, TapGesture } from '../model/input'
import type { SceneCameraPort } from '../../../shared/lib/scene-camera'
import { pickDetail } from '../model/picking'

export function ExplorationControls({ region, onSelect, blocked = false, festive = false, port, framing }: { region: RefObject<HTMLDivElement | null>; onSelect: (id: string) => void; blocked?: boolean; festive?: boolean; port?: RefObject<SceneCameraPort | null>; framing?: {width:number;height:number;target:[number,number,number]} }) {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const keyboard = useRef(new KeyboardInput())
  const gesture = useRef(new TapGesture())
  const baseZoom = useRef(1)
  const locked = useRef(false)
  const clearInput = useRef(() => {})
  const { camera, gl, scene, raycaster, size, invalidate } = useThree()
  const ortho = camera as OrthographicCamera

  const minZoom = festive ? 0.48 : limits.minZoom
  const maxZoom = festive ? 1.4 : limits.maxZoom
  const stopInertia = () => {
    const control = controls.current
    if (!control) return
    const position = camera.position.clone()
    const damping = control.dampingFactor
    control.dampingFactor = 1; control.update()
    camera.position.copy(position); control.update(); control.dampingFactor = damping
  }
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => { setReduced(query.matches); stopInertia(); invalidate() }
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [invalidate])
  useLayoutEffect(() => {
    const lock = (value: boolean) => {
      stopInertia(); clearInput.current(); locked.current = value
      if (controls.current) controls.current.enabled = !value
    }
    if (port) port.current = {
      lock,
      capture: () => ({ position: camera.position.toArray() as [number, number, number], target: controls.current!.target.toArray() as [number, number, number], zoom: ortho.zoom / baseZoom.current }),
      apply: pose => {
        stopInertia()
        camera.position.set(...pose.position); controls.current!.target.set(...pose.target)
        ortho.zoom = baseZoom.current * pose.zoom; ortho.updateProjectionMatrix()
        camera.lookAt(controls.current!.target)
        controls.current!.update(); invalidate()
      },
    }
    return () => { if (port) port.current = null }
  })
  useLayoutEffect(() => {
    stopInertia(); clearInput.current(); locked.current = blocked
    if (controls.current) controls.current.enabled = !blocked
  }, [blocked])

  useLayoutEffect(() => {
    if (size.width <= 0 || size.height <= 0) return
    const base = Math.min(size.width / (framing?.width??15), size.height / (framing?.height??12))
    const relative = locked.current ? ortho.zoom / baseZoom.current : clamp(ortho.zoom / baseZoom.current, minZoom, maxZoom)
    baseZoom.current = base
    ortho.zoom = base * relative
    ortho.updateProjectionMatrix()
    if (controls.current) {
      controls.current.minZoom = base * minZoom
      controls.current.maxZoom = base * maxZoom
    }
    invalidate()
  }, [size.width, size.height, ortho, invalidate, minZoom, maxZoom, framing?.width, framing?.height])

  useFrame((_, dt) => {
    const control = controls.current
    if (locked.current || !control || !keyboard.current.held.size) return
    const step = keyboard.current.step(dt)
    control.enableDamping = false
    control.setAzimuthalAngle(control.getAzimuthalAngle() + step.azimuth)
    control.setPolarAngle(clamp(control.getPolarAngle() + step.polar, limits.minPolar, limits.maxPolar))
    ortho.zoom = clamp(ortho.zoom * step.zoom, baseZoom.current * minZoom, baseZoom.current * maxZoom)
    ortho.updateProjectionMatrix()
    control.update()
    control.enableDamping = !reduced
    invalidate()
  }, -2)

  useEffect(() => {
    const canvas = gl.domElement
    const area = region.current
    if (!area) return
    const pointers = new Set<number>()
    const pick = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const point = new Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1)
      return pickDetail(raycaster, point, camera, scene)
    }
    const down = (event: PointerEvent) => {
      if (locked.current) { event.preventDefault(); return }
      pointers.add(event.pointerId)
      if (event.button !== 0) { gesture.current.cancel(); return }
      area.focus({ preventScroll: true })
      stopInertia()
      gesture.current.begin(event.pointerId, event.clientX, event.clientY, event.timeStamp, pick(event))
      if (pointers.size > 1 || keyboard.current.held.size) gesture.current.cancel()
    }
    const move = (event: PointerEvent) => gesture.current.move(event.pointerId, event.clientX, event.clientY)
    const up = (event: PointerEvent) => {
      if (locked.current || !pointers.has(event.pointerId)) return
      const rect = canvas.getBoundingClientRect()
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
      const selected = gesture.current.end(event.pointerId, event.clientX, event.clientY, event.timeStamp, pick(event), inside)
      pointers.delete(event.pointerId)
      if (pointers.size) gesture.current.cancel()
      if (selected) onSelect(selected)
    }
    const cancel = (event: Event) => {
      gesture.current.cancel()
      if (event instanceof PointerEvent) pointers.delete(event.pointerId)
    }
    const clear = () => {
      keyboard.current.clear(); gesture.current.reset()
      // pointercancel завершает также внутренний жест OrbitControls.
      for (const pointerId of pointers) canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId, bubbles: true }))
      pointers.clear()
    }
    clearInput.current = clear
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat && !keyboard.current.held.has(event.key)) return
      if (locked.current || document.activeElement !== area || !cameraKeys.has(event.key) || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      gesture.current.cancel()
      if (!keyboard.current.held.size) stopInertia()
      keyboard.current.press(event.key)
      invalidate()
    }
    const keyup = (event: KeyboardEvent) => keyboard.current.release(event.key)
    canvas.addEventListener('pointerdown', down, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, true)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('wheel', cancel)
    canvas.addEventListener('lostpointercapture', cancel)
    area.addEventListener('keydown', keydown)
    area.addEventListener('blur', clear)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    return () => {
      clear(); clearInput.current = () => {}
      canvas.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up, true)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('wheel', cancel)
      canvas.removeEventListener('lostpointercapture', cancel)
      area.removeEventListener('keydown', keydown)
      area.removeEventListener('blur', clear)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
    }
  }, [camera, gl, scene, raycaster, region, onSelect, invalidate])

  return <OrbitControls ref={controls} makeDefault target={framing?.target??[0, 0.65, 0]} enablePan={false} minPolarAngle={limits.minPolar} maxPolarAngle={limits.maxPolar} enableDamping={!reduced} dampingFactor={0.12} />
}
