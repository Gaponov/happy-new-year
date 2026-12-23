import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { WinterTown, secrets, type SecretId } from '../../../entities/winter-town'
import { ExplorationControls } from '../../../features/explore-island'

export function IslandScene() {
  const region = useRef<HTMLDivElement>(null)
  const keyboardInput = useRef(false)
  const [keyboardFocus, setKeyboardFocus] = useState(false)
  const [selection, setSelection] = useState<{ id: SecretId; sequence: number } | null>(null)
  const [active, setActive] = useState<SecretId | null>(null)
  const select = useCallback((id: string) => {
    const detail = secrets.find(secret => secret.id === id)
    if (!detail) return
    setActive(detail.id)
    setSelection(previous => ({ id: detail.id, sequence: (previous?.sequence ?? 0) + 1 }))
  }, [])
  useEffect(() => {
    const pointer = () => { keyboardInput.current = false; setKeyboardFocus(false) }
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Tab') keyboardInput.current = true
    }
    document.addEventListener('pointerdown', pointer, true)
    document.addEventListener('keydown', keyboard, true)
    return () => {
      document.removeEventListener('pointerdown', pointer, true)
      document.removeEventListener('keydown', keyboard, true)
    }
  }, [])
  useEffect(() => {
    if (!selection) return
    const timeout = window.setTimeout(() => setActive(null), 900)
    return () => window.clearTimeout(timeout)
  }, [selection])
  return <section className="island-exploration" aria-label="Исследование зимнего острова">
    <div ref={region} className="scene" data-keyboard-focus={keyboardFocus} tabIndex={0} role="group" aria-label="Обзор зимнего города" aria-describedby="camera-help"
      onFocus={() => setKeyboardFocus(keyboardInput.current)}
      onBlur={() => setKeyboardFocus(false)}
      onKeyDown={event => { if (event.key !== 'Tab') setKeyboardFocus(true) }}>
      <span className="keyboard-focus-hint" aria-hidden="true">Управление камерой · стрелки и + / −</span>
      <Canvas orthographic camera={{ position: [9, 8, 12], near: 0.1, far: 100, zoom: 1 }} frameloop="demand" dpr={[1, 2]} fallback={<p>Для просмотра острова нужен браузер с поддержкой WebGL.</p>}>
        <WinterTown active={active} />
        <ExplorationControls region={region} onSelect={select} />
      </Canvas>
    </div>
    <aside className="exploration-sidebar" aria-label="Управление и находки">
      <div id="camera-help" className="controls-help">
        <h2>Присмотритесь</h2>
        <p>Поворачивайте остров и нажимайте на необычные детали.</p>
        <dl>
          <div><dt>Мышь</dt><dd>Тяните — обзор<br />Колесо — масштаб</dd></div>
          <div><dt>Клавиатура</dt><dd>Tab — фокус на острове<br />← → — вращение<br />↑ ↓ — наклон<br />+ / − — масштаб</dd></div>
          <div><dt>Касание</dt><dd>Один палец — обзор<br />Два — масштаб</dd></div>
        </dl>
      </div>
      <p className="selection" aria-live="polite" aria-atomic="true" key={selection?.sequence}>{selection ? `Вы заметили: ${secrets.find(detail => detail.id === selection.id)?.name}` : 'Первый огонёк у площади приглашает присмотреться.'}</p>
    </aside>
  </section>
}
