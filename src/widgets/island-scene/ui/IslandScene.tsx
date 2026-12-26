import { PCFShadowMap } from 'three'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react'
import { createAwakening } from '../../../features/awaken-secret'
import { createSecretAudio, secretAudioUrls } from '../../../shared/lib/audio'
import { Canvas } from '@react-three/fiber'
import { LivingArtTown, artFraming, artFinaleView, artSecretPosition, reactionDurations, secrets, type SecretId, type TownViewProps } from '../../../entities/winter-town'
import { createFinale, FinaleDirector } from '../../../features/play-finale'
import type { SceneCameraPort, CameraPose, FinaleView } from '../../../shared/lib/scene-camera'
import { ExplorationControls } from '../../../features/explore-island'
import { SearchHint, useSearchHint } from '../../../features/search-hint'

const hintCandidates = secrets.map(secret => secret.id)
const openingHint = 'У фонаря возле входной арки есть выключатель. Попробуйте разбудить город.'

export function IslandScene({town:TownView=LivingArtTown,framing=artFraming,finaleView=artFinaleView}:{town?:ComponentType<TownViewProps>;finaleView?:FinaleView|null;framing?:{width:number;height:number;target:[number,number,number]}}={}) {
  const [awakening] = useState(() => createAwakening(() => window.localStorage))
  const { progress, startedAtBySecret, status, repeat, generation } = useSyncExternalStore(awakening.subscribe, awakening.getSnapshot)
  const startedAt = startedAtBySecret['lamp-switch'] ?? null
  const initialPose: CameraPose = { position: [9, 8, 12], target: framing.target, zoom: 1 }
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [finale] = useState(() => {
    const model = createFinale()
    const saved = awakening.getSnapshot().progress
    const last = saved.foundSecrets.at(-1)
    if (saved.finaleCompleted && last) model.restore(artSecretPosition(last), reduced())
    return model
  })
  const { mode, phase, run } = useSyncExternalStore(finale.subscribe, finale.getSnapshot)
  const hint = useSearchHint({found:progress.foundSecrets,candidates:hintCandidates,generation,exploring:mode==='exploring'})
  const hintButton = useRef<HTMLButtonElement>(null)
  const port = useRef<SceneCameraPort | null>(null)
  const origin = useRef<CameraPose | null>(initialPose)
  const skipButton = useRef<HTMLButtonElement>(null)
  const replayButton = useRef<HTMLButtonElement>(null)
  const resetButton = useRef<HTMLButtonElement>(null)
  const wasMode = useRef(mode)
  useEffect(() => {
    if (wasMode.current === mode) return
    ;(mode === 'playing' ? skipButton : mode === 'festive' ? replayButton : resetButton).current?.focus({ preventScroll: true })
    wasMode.current = mode
  }, [mode])
  useEffect(() => finale.subscribe(() => {
    if (finale.getSnapshot().mode === 'festive') awakening.finish()
  }), [awakening, finale])
  const awakened = progress.foundSecrets.includes('lamp-switch')
  const count = progress.foundSecrets.length
  const [discovered, setDiscovered] = useState<SecretId | null>(null)
  const discoveryName = secrets.find(secret => secret.id === discovered)?.name
  useEffect(() => {
    const audio = createSecretAudio(secretAudioUrls(import.meta.env.BASE_URL))
    awakening.attachAudio(audio)
    return () => { awakening.attachAudio(null); audio.dispose() }
  }, [awakening])
  const region = useRef<HTMLDivElement>(null)
  const keyboardInput = useRef(false)
  const [keyboardFocus, setKeyboardFocus] = useState(false)
  const [selection, setSelection] = useState<{ id: SecretId; sequence: number } | null>(null)
  const [active, setActive] = useState<SecretId | null>(null)
  const select = useCallback((id: string) => {
    const control = port.current
    if (finale.getSnapshot().mode === 'playing' || !control) return
    const detail = secrets.find(secret => secret.id === id)
    if (!detail) return
    if (finale.getSnapshot().mode === 'exploring') {
      const result = awakening.select(detail.id)
      if (!result.discovered) return
      setDiscovered(detail.id)
      if (result.becameLast) {
        origin.current = control.capture()
        control.lock(true)
        setActive(null); setSelection(null)
        finale.start(window.matchMedia('(prefers-reduced-motion: reduce)').matches, artSecretPosition(detail.id), reactionDurations[detail.id])
        return
      }
      if (document.activeElement === hintButton.current) region.current?.focus({preventScroll:true})
    } else awakening.repeat(detail.id)
    setActive(detail.id)
    setSelection(previous => ({ id: detail.id, sequence: (previous?.sequence ?? 0) + 1 }))
  }, [awakening, finale])
  const replay = () => {
    if (finale.getSnapshot().mode !== 'festive' || !port.current) return
    origin.current = port.current.capture()
    port.current.lock(true)
    setActive(null); setSelection(null); setDiscovered(null)
    awakening.settle()
    finale.replay(reduced())
  }
  const reset = () => {
    const control = port.current
    if (finale.getSnapshot().mode === 'playing' || !control || !window.confirm('Начать заново? Все найденные секреты будут сброшены.')) return
    control.lock(true)
    awakening.reset(); finale.reset()
    setActive(null); setSelection(null); setDiscovered(null)
    origin.current = initialPose
    control.apply(initialPose); control.lock(false)
    region.current?.focus({preventScroll:true})
  }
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
  useLayoutEffect(() => {
    if (!selection) return
    const timeout = window.setTimeout(() => setActive(null), 900)
    return () => window.clearTimeout(timeout)
  }, [selection])
  return <section data-finale-mode={mode} className="island-exploration" aria-label="Исследование зимнего острова">
    <div ref={region} className="scene" data-keyboard-focus={keyboardFocus} tabIndex={mode === 'playing' ? -1 : 0} role="group" aria-label="Обзор зимнего города" aria-describedby="camera-help"
      onFocus={() => setKeyboardFocus(keyboardInput.current)}
      onBlur={() => setKeyboardFocus(false)}
      onKeyDown={event => { if (mode !== 'playing' && event.key !== 'Tab') setKeyboardFocus(true) }}>
      <span className="keyboard-focus-hint" aria-hidden="true">Управление камерой · стрелки и + / −</span>
      <Canvas shadows={finaleView?{type:PCFShadowMap}:false} orthographic camera={{ position: [9, 8, 12], near: 0.1, far: 100, zoom: 1 }} frameloop="demand" dpr={[1, 2]} fallback={<p>Для просмотра острова нужен браузер с поддержкой WebGL.</p>}>
        <TownView active={active} awakened={awakened} key={generation} startedAt={startedAt} foundSecrets={progress.foundSecrets} startedAtBySecret={startedAtBySecret} previewAll={false} echo={mode==='festive'?repeat:null} celebration={finale.visual} />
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
        <p className="search-intro">{mode === 'playing' ? 'Город поднимается к звёздам. Управление вернётся после превращения.' : mode === 'festive' ? 'Праздничный мир открыт для исследования.' : count === 0 ? openingHint : 'Продолжайте исследовать город.'}</p>
        <dl>
          <div><dt>Мышь</dt><dd>Тяните — обзор<br />Колесо — масштаб</dd></div>
          <div><dt>Клавиатура</dt><dd>Tab — фокус на острове<br />← → — вращение<br />↑ ↓ — наклон<br />+ / − — масштаб</dd></div>
          <div><dt>Касание</dt><dd>Один палец — обзор<br />Два — масштаб</dd></div>
        </dl>
      </div>
      <div className="progress"><p aria-label={`Найдено секретов: ${count} из ${hintCandidates.length}`}>{count} из {hintCandidates.length}</p></div>
      <SearchHint {...hint} buttonRef={hintButton} />
      <button className="sound-toggle" type="button" aria-pressed={progress.soundEnabled} onClick={awakening.toggleSound}>Звук: {progress.soundEnabled ? 'включён' : 'выключен'}</button>
      <div className="game-controls">
        {mode === 'playing' && <button ref={skipButton} type="button" onClick={() => finale.skip(run)}>Пропустить</button>}
        {mode === 'festive' && <button ref={replayButton} type="button" onClick={replay}>Повторить финал</button>}
        {mode !== 'playing' && <button ref={resetButton} type="button" onClick={reset}>Начать заново</button>}
        <p role="status" aria-live="polite">{phase}</p>
      </div>
      {status && <p className="storage-status" role="status">{status}</p>}
      <p className="selection" role="status" aria-live="polite" aria-atomic="true">{mode !== 'festive' && discoveryName ? `Найден секрет: ${discoveryName}. ${count} из ${hintCandidates.length}.` : ''}</p>
    </aside>
  </section>
}
