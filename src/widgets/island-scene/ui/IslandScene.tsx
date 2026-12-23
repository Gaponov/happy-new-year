import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createAwakening } from '../../../features/awaken-secret'
import { createSwitchAudio } from '../../../shared/lib/audio'
import { Canvas } from '@react-three/fiber'
import { WinterTown, secrets, type SecretId } from '../../../entities/winter-town'
import { ExplorationControls } from '../../../features/explore-island'

export function IslandScene() {
  const [awakening] = useState(() => createAwakening(() => window.localStorage))
  const { progress, startedAt, status } = useSyncExternalStore(awakening.subscribe, awakening.getSnapshot)
  const awakened = progress.foundSecrets.includes('lamp-switch')
  useEffect(() => {
    const audio = createSwitchAudio(`${import.meta.env.BASE_URL}audio/lamp-switch.wav`)
    awakening.attachAudio(audio)
    return () => { awakening.attachAudio(null); audio.dispose() }
  }, [awakening])
  const region = useRef<HTMLDivElement>(null)
  const keyboardInput = useRef(false)
  const [keyboardFocus, setKeyboardFocus] = useState(false)
  const [selection, setSelection] = useState<{ id: SecretId; sequence: number } | null>(null)
  const [active, setActive] = useState<SecretId | null>(null)
  const select = useCallback((id: string) => {
    const detail = secrets.find(secret => secret.id === id)
    if (!detail) return
    awakening.select(detail.id)
    setActive(detail.id)
    setSelection(previous => ({ id: detail.id, sequence: (previous?.sequence ?? 0) + 1 }))
  }, [awakening])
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
        <WinterTown active={active} awakened={awakened} startedAt={startedAt} />
        <ExplorationControls region={region} onSelect={select} />
      </Canvas>
    </div>
    <aside className="exploration-sidebar" aria-label="Управление и находки">
      <div id="camera-help" className="controls-help">
        <h2>Присмотритесь</h2>
        <p>{awakened ? 'Огоньки проснулись. Продолжайте рассматривать город.' : 'У первого огонька есть выключатель. Попробуйте разбудить город.'}</p>
        <dl>
          <div><dt>Мышь</dt><dd>Тяните — обзор<br />Колесо — масштаб</dd></div>
          <div><dt>Клавиатура</dt><dd>Tab — фокус на острове<br />← → — вращение<br />↑ ↓ — наклон<br />+ / − — масштаб</dd></div>
          <div><dt>Касание</dt><dd>Один палец — обзор<br />Два — масштаб</dd></div>
        </dl>
      </div>
      <div className="progress"><p aria-label="Найдено секретов">{progress.foundSecrets.length} из 7</p><small>В этой версии доступен один секрет</small></div>
      <button className="sound-toggle" type="button" aria-pressed={progress.soundEnabled} onClick={awakening.toggleSound}>Звук: {progress.soundEnabled ? 'включён' : 'выключен'}</button>
      {status && <p className="storage-status" role="status">{status}</p>}
      <p className="selection" aria-live="polite" aria-atomic="true" key={selection?.sequence}>{selection ? `${selection.id === 'lamp-switch' ? 'Город стал теплее! Вы нашли: ' : 'Вы заметили: '}${secrets.find(detail => detail.id === selection.id)?.name}` : awakened ? 'Фонари уже горят. Можно продолжить осмотр острова.' : 'Присмотритесь к выключателю у первого огонька.'}</p>
    </aside>
  </section>
}
