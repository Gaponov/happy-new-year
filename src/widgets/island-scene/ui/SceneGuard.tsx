import { Component, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Quaternion, Vector3, type OrthographicCamera } from 'three'
import { createRenderQuality } from '../model/render-quality'

export type SceneFailure = 'unsupported' | 'render' | 'context-lost'

/** Ошибки дерева R3F не должны уничтожать интерфейс и владельца сохранения. */
export class SceneBoundary extends Component<{ children: ReactNode; onFailure: (reason: SceneFailure) => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { this.props.onFailure(/WebGL.*context/i.test(error.message) ? 'unsupported' : 'render') }
  render() { return this.state.failed ? null : this.props.children }
}

/** Последний кадр R3F: перехватываем исключение renderer и подтверждаем
 * готовность только после фактического render с объектами. */
export function SceneGuard({ onReady, onFailure, onDprChange, playing }: { onReady: () => void; onFailure: (reason: SceneFailure) => void; onDprChange:(dpr:number)=>void;playing:boolean }) {
  const { gl, setFrameloop } = useThree()
  const previous = useMemo(() => ({position:new Vector3(),rotation:new Quaternion(),zoom:0,stamp:0}), [])
  const quality = useMemo(createRenderQuality, [])
  const ready = useRef(false)
  const failed = useRef(false)
  const fail = (reason: SceneFailure) => {
    if (failed.current) return
    failed.current = true
    setFrameloop('never')
    onFailure(reason)
  }
  useEffect(() => {
    const canvas = gl.domElement
    const lost = (event: Event) => {
      // Не полагаемся на автоматическое восстановление старого renderer:
      // пользователь пересоздаёт сцену, не перезагружая владельца прогресса.
      event.preventDefault()
      fail('context-lost')
    }
    canvas.addEventListener('webglcontextlost', lost)
    return () => canvas.removeEventListener('webglcontextlost', lost)
  }, [gl, onFailure, setFrameloop])
  useFrame(({ scene, camera, viewport }) => {
    if (failed.current) return
    try {
      const context = gl.getContext()
      if (context.isContextLost()) { fail('context-lost'); return }
      const stamp=performance.now(),zoom=(camera as OrthographicCamera).zoom
      const moving=camera.position.distanceToSquared(previous.position)>1e-8 ||
        1-Math.abs(camera.quaternion.dot(previous.rotation))>1e-8 || Math.abs(zoom-previous.zoom)>1e-5
      const dt=stamp-previous.stamp
      previous.position.copy(camera.position);previous.rotation.copy(camera.quaternion);previous.zoom=zoom;previous.stamp=stamp
      gl.render(scene, camera)
      if (context.isContextLost()) { fail('context-lost'); return }
      if (ready.current) {
        const next=quality.sample({active:!document.hidden&&(moving||playing),dt,cpu:performance.now()-stamp,dpr:viewport.dpr})
        if(next!==null)onDprChange(next)
      }
      if (!ready.current && gl.info.render.calls > 0) {
        ready.current = true
        onReady()
      }
    } catch { fail('render') }
  }, 1)
  return null
}
