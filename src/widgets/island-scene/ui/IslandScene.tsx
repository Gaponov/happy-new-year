import { PCFShadowMap } from 'three'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react'
import { createAwakening } from '../../../features/awaken-secret'
import { createSwitchAudio } from '../../../shared/lib/audio'
import { Canvas } from '@react-three/fiber'
import { LivingArtTown, artFraming, artFinaleView, artSecretPosition, secrets, type SecretId, type TownViewProps } from '../../../entities/winter-town'
import { createFinale, FinaleDirector } from '../../../features/play-finale'
import type { SceneCameraPort, CameraPose, FinaleView } from '../../../shared/lib/scene-camera'
import { ExplorationControls } from '../../../features/explore-island'

export function IslandScene({town:TownView=LivingArtTown,framing=artFraming,finaleView=artFinaleView}:{town?:ComponentType<TownViewProps>;finaleView?:FinaleView|null;framing?:{width:number;height:number;target:[number,number,number]}}={}) {
  const [awakening] = useState(() => createAwakening(() => window.localStorage))
  const { progress, startedAt, status } = useSyncExternalStore(awakening.subscribe, awakening.getSnapshot)
  const [finale] = useState(createFinale)
  const { mode, phase } = useSyncExternalStore(finale.subscribe, finale.getSnapshot)
  const port = useRef<SceneCameraPort | null>(null)
  const origin = useRef<CameraPose | null>(null)
  const [settled, setSettled] = useState(false)
  const prototypeButton = useRef<HTMLButtonElement>(null)
  const skipButton = useRef<HTMLButtonElement>(null)
  const returnButton = useRef<HTMLButtonElement>(null)
  const wasMode = useRef(mode)
  useEffect(() => {
    if (wasMode.current === mode) return
    ;(mode === 'playing' ? skipButton : mode === 'festive' ? returnButton : prototypeButton).current?.focus({ preventScroll: true })
    wasMode.current = mode
  }, [mode])
  // ВРЕМЕННО: удалить обе команды и этот блок в 06-complete-greeting.
  const showPrototype = () => {
    if (finale.getSnapshot().mode !== 'exploring' || !port.current) return
    origin.current = port.current.capture(); port.current.lock(true)
    setSettled(true); setActive(null); setSelection(null)
    finale.start(window.matchMedia('(prefers-reduced-motion: reduce)').matches,finaleView?artSecretPosition('lamp-switch'):undefined)
  }
  const returnToExploration = () => {
    if (!finale.reset()) return
    if (origin.current) port.current?.apply(origin.current)
    port.current?.lock(false); setActive(null); setSelection(null)
  }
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
    if (finale.getSnapshot().mode === 'playing') return
    const detail = secrets.find(secret => secret.id === id)
    if (!detail) return
    if (awakening.select(detail.id)) setSettled(false)
    setActive(detail.id)
    setSelection(previous => ({ id: detail.id, sequence: (previous?.sequence ?? 0) + 1 }))
  }, [awakening, finale])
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
  return <section data-finale-mode={mode} className="island-exploration" aria-label="Исследование зимнего острова">
    <div ref={region} className="scene" data-keyboard-focus={keyboardFocus} tabIndex={0} role="group" aria-label="Обзор зимнего города" aria-describedby="camera-help"
      onFocus={() => setKeyboardFocus(keyboardInput.current)}
      onBlur={() => setKeyboardFocus(false)}
      onKeyDown={event => { if (event.key !== 'Tab') setKeyboardFocus(true) }}>
      <span className="keyboard-focus-hint" aria-hidden="true">Управление камерой · стрелки и + / −</span>
      <Canvas shadows={finaleView?{type:PCFShadowMap}:false} orthographic camera={{ position: [9, 8, 12], near: 0.1, far: 100, zoom: 1 }} frameloop="demand" dpr={[1, 2]} fallback={<p>Для просмотра острова нужен браузер с поддержкой WebGL.</p>}>
        <TownView active={active} awakened={awakened} startedAt={settled ? null : startedAt} celebration={finale.visual} />
        <ExplorationControls region={region} onSelect={select} blocked={mode === 'playing'} festive={mode === 'festive'} port={port} framing={framing} />
        <FinaleDirector finale={finale} port={port} origin={origin} view={finaleView??undefined} />
      </Canvas>
      {mode === 'festive' && <div className="finale-greeting" role="region" aria-label="Новогоднее поздравление">
        <p>Даже маленький огонёк способен разбудить целый мир.</p>
        <p>Пусть в новом году будет больше тепла, смелых идей и людей, с которыми можно создавать удивительное.</p>
        <h2>С Новым годом, Frontend Universe!</h2>
      </div>}
    </div>
    <aside className="exploration-sidebar" aria-label="Управление и находки">
      <div id="camera-help" className="controls-help">
        <h2>Присмотритесь</h2>
        <p>{mode === 'playing' ? 'Город поднимается к звёздам. Управление вернётся после превращения.' : mode === 'festive' ? 'Праздничный мир открыт для исследования.' : awakened ? 'Огоньки проснулись. Продолжайте рассматривать город.' : 'У фонаря возле входной арки есть выключатель. Попробуйте разбудить город.'}</p>
        <dl>
          <div><dt>Мышь</dt><dd>Тяните — обзор<br />Колесо — масштаб</dd></div>
          <div><dt>Клавиатура</dt><dd>Tab — фокус на острове<br />← → — вращение<br />↑ ↓ — наклон<br />+ / − — масштаб</dd></div>
          <div><dt>Касание</dt><dd>Один палец — обзор<br />Два — масштаб</dd></div>
        </dl>
      </div>
      <div className="progress"><p aria-label="Найдено секретов">{progress.foundSecrets.length} из 7</p><small>В этой версии доступен один секрет</small></div>
      <button className="sound-toggle" type="button" aria-pressed={progress.soundEnabled} onClick={awakening.toggleSound}>Звук: {progress.soundEnabled ? 'включён' : 'выключен'}</button>
      {/* ВРЕМЕННО: обе кнопки прототипа и обработчики удалить в 06-complete-greeting. */}
      <div className="prototype-controls">
        <small>Демонстрация прототипа</small>
        {mode === 'exploring' && <button ref={prototypeButton} type="button" onClick={showPrototype}>Показать прототип финала</button>}
        {mode === 'playing' && <button ref={skipButton} type="button" onClick={finale.skip}>Пропустить</button>}
        {mode === 'festive' && <button ref={returnButton} type="button" onClick={returnToExploration}>Вернуться к исследованию</button>}
        <p role="status" aria-live="polite">{phase}</p>
      </div>
      {status && <p className="storage-status" role="status">{status}</p>}
      <p className="selection" aria-live="polite" aria-atomic="true" key={selection?.sequence}>{mode === 'playing' ? 'Идёт демонстрация финала; находки не меняются.' : mode === 'festive' ? 'Это прототип праздничного мира. Игровое прохождение ещё не завершено.' : selection ? `${selection.id === 'lamp-switch' ? 'Город стал теплее! Вы нашли: ' : 'Вы заметили: '}${secrets.find(detail => detail.id === selection.id)?.name}` : awakened ? 'Фонари уже горят. Можно продолжить осмотр острова.' : 'Присмотритесь к выключателю на фонаре у входной арки.'}</p>
    </aside>
  </section>
}
