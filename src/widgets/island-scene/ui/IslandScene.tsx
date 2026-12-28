import { PCFShadowMap } from 'three'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react'
import { createAwakening } from '../../../features/awaken-secret'
import { createSoundscapeAudio, soundscapeAudioUrls, secretAudioUrls } from '../../../shared/lib/audio'
import { Canvas } from '@react-three/fiber'
import { SceneBoundary, SceneGuard, type SceneFailure } from './SceneGuard'
import { LivingArtTown, artFraming, artFinaleView, artSecretPosition, reactionDurations, secrets, type SecretId, type TownViewProps } from '../../../entities/winter-town'
import { createFinale, FinaleDirector } from '../../../features/play-finale'
import type { SceneCameraPort, CameraPose, FinaleView } from '../../../shared/lib/scene-camera'
import { ExplorationControls } from '../../../features/explore-island'
import { SearchHint, useSearchHint } from '../../../features/search-hint'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'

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
  const [resetOpen, setResetOpen] = useState(false)
  const [sceneStatus, setSceneStatus] = useState<'loading'|'ready'|SceneFailure>('loading')
  const [sceneAttempt, setSceneAttempt] = useState(0)
  const [dprLimit, setDprLimit] = useState(2)
  const ready = sceneStatus === 'ready'
  const failed = sceneStatus !== 'loading' && !ready
  const retryButton = useRef<HTMLButtonElement>(null)
  const retryFocus = useRef(false)
  const hint = useSearchHint({found:progress.foundSecrets,candidates:hintCandidates,generation,exploring:mode==='exploring' && ready})
  const hintButton = useRef<HTMLButtonElement>(null)
  const port = useRef<SceneCameraPort | null>(null)
  const origin = useRef<CameraPose | null>(initialPose)
  const skipButton = useRef<HTMLButtonElement>(null)
  const replayButton = useRef<HTMLButtonElement>(null)
  const resetButton = useRef<HTMLButtonElement>(null)
  const region = useRef<HTMLDivElement>(null)
  const greeting = useRef<HTMLDivElement>(null)
  const wasMode = useRef(mode)
  useEffect(() => {
    if (wasMode.current === mode) return
    // Не перехватываем фокус у открытых титров или других элементов вне игры.
    const focused = document.activeElement
    if (mode !== 'exploring' && (focused === document.body || focused === region.current)) {
      if (mode === 'festive' && window.matchMedia('(max-width: 760px), (max-height: 720px)').matches) greeting.current?.focus()
      else (mode === 'playing' ? skipButton : replayButton).current?.focus()
    }
    wasMode.current = mode
  }, [mode])
  useEffect(() => finale.subscribe(() => {
    if (finale.getSnapshot().mode === 'festive') awakening.finish()
  }), [awakening, finale])
  const awakened = progress.foundSecrets.includes('lamp-switch')
  const count = progress.foundSecrets.length
  const [discovered, setDiscovered] = useState<SecretId | null>(null)
  const discoveryName = secrets.find(secret => secret.id === discovered)?.name
  const sceneReady=useRef(false)
  const audioRef=useRef<ReturnType<typeof createSoundscapeAudio>|null>(null)
  const interrupted = useRef(false)
  const markSceneReady = useCallback(() => {
    if (interrupted.current) {
      interrupted.current = false
      if (finale.getSnapshot().mode === 'playing') finale.skip()
      awakening.settle()
    }
    sceneReady.current = true
    setSceneStatus('ready')
  }, [awakening, finale])
  const failScene = useCallback((reason: SceneFailure) => {
    sceneReady.current = false
    audioRef.current?.sync()
    audioRef.current?.stop()
    try { port.current?.lock(true) } catch { /* Уничтожаем повреждённую сцену. */ }
    interrupted.current = true
    setActive(null); setSelection(null); setResetOpen(false)
    setSceneStatus(reason)
  }, [])
  useEffect(() => {
    if (!failed) return
    const focused = document.activeElement
    if (focused === document.body || region.current?.contains(focused)) retryButton.current?.focus()
  }, [failed])
  const retry = () => {
    retryFocus.current = document.activeElement === retryButton.current
    origin.current = initialPose
    setSceneStatus('loading')
    setSceneAttempt(value => value + 1)
  }
  useEffect(() => {
    const audio=createSoundscapeAudio({
      tracks:soundscapeAudioUrls(import.meta.env.BASE_URL),
      effects:secretAudioUrls(import.meta.env.BASE_URL),
      readState:()=>({
        enabled:awakening.getSnapshot().progress.soundEnabled,
        sceneReady:sceneReady.current,
        ...finale.getSnapshot(),
        ...finale.audioCue(),
      }),
    })
    audioRef.current=audio
    awakening.attachAudio(audio)
    const offProgress=awakening.subscribe(audio.sync)
    const offFinale=finale.subscribe(audio.sync)
    return ()=>{offProgress();offFinale();awakening.attachAudio(null);audioRef.current=null;audio.dispose()}
  }, [awakening,finale])
  useEffect(() => {
    if (!ready) return
    audioRef.current?.sync()
    if (retryFocus.current) {
      retryFocus.current = false
      if (document.activeElement === document.body) region.current?.focus()
    }
  }, [ready])
  const keyboardInput = useRef(false)
  const [keyboardFocus, setKeyboardFocus] = useState(false)
  const [selection, setSelection] = useState<{ id: SecretId; sequence: number } | null>(null)
  const [active, setActive] = useState<SecretId | null>(null)
  const select = useCallback((id: string) => {
    const control = port.current
    if (!sceneReady.current || finale.getSnapshot().mode === 'playing' || !control) return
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
    if (!sceneReady.current || finale.getSnapshot().mode !== 'festive' || !port.current) return
    origin.current = port.current.capture()
    port.current.lock(true)
    setActive(null); setSelection(null); setDiscovered(null)
    awakening.settle()
    finale.replay(reduced())
  }
  const requestReset = () => {
    if (!sceneReady.current || finale.getSnapshot().mode === 'playing' || !port.current) return
    setResetOpen(true)
  }
  const cancelReset = () => {
    setResetOpen(false)
    resetButton.current?.focus({preventScroll:true})
  }
  const reset = () => {
    setResetOpen(false)
    const control = port.current
    if (!sceneReady.current || finale.getSnapshot().mode === 'playing' || !control) return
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
  return <section data-finale-mode={mode} data-scene-status={sceneStatus} className="island-exploration" aria-label="Исследование зимнего острова">
    <div className="scene-stage">
    <div ref={region} className="scene" data-keyboard-focus={keyboardFocus} tabIndex={!ready || mode === 'playing' ? -1 : 0} role="group" aria-label="Обзор зимнего города" aria-describedby="camera-help"
      onFocus={() => setKeyboardFocus(keyboardInput.current)}
      onBlur={() => setKeyboardFocus(false)}
      onKeyDown={event => { if (mode !== 'playing' && event.key !== 'Tab') setKeyboardFocus(true) }}>
      <span className="keyboard-focus-hint" aria-hidden="true">Управление камерой · стрелки и + / −</span>
      {sceneStatus === 'loading' && <div className="scene-status" role="status">Зимний город загружается…</div>}
      {failed && <div className="scene-status scene-error">
        <h2 role="alert">{sceneStatus === 'context-lost' ? 'Графический контекст потерян' : 'Не удалось показать зимний город'}</h2>
        <p>Ваши находки сохранены в текущем прохождении. Попробуйте загрузить сцену ещё раз.</p>
        <button ref={retryButton} type="button" onClick={retry}>Повторить загрузку сцены</button>
      </div>}
      {!failed && <SceneBoundary key={sceneAttempt} onFailure={failScene}><Canvas shadows={finaleView?{type:PCFShadowMap}:false} orthographic camera={{ position: [9, 8, 12], near: 0.1, far: 100, zoom: 1 }} frameloop="demand" dpr={[1, dprLimit]} fallback={<p>Для просмотра острова нужен браузер с поддержкой WebGL.</p>}>
        <TownView active={active} awakened={awakened} key={generation} startedAt={startedAt} foundSecrets={progress.foundSecrets} startedAtBySecret={startedAtBySecret} previewAll={false} echo={mode==='festive'?repeat:null} celebration={finale.visual} />
        <ExplorationControls region={region} onSelect={select} blocked={!ready || mode === 'playing' || resetOpen} festive={mode === 'festive'} port={port} framing={framing} />
        <SceneGuard onReady={markSceneReady} onFailure={failScene} onDprChange={setDprLimit} playing={mode === 'playing'} />
        <FinaleDirector finale={finale} port={port} origin={origin} view={finaleView??undefined} />
      </Canvas></SceneBoundary>}
    </div>
      {mode === 'festive' && <div ref={greeting} tabIndex={-1} className="finale-greeting" role="region" aria-label="Новогоднее поздравление">
        <p>Даже маленький огонёк способен разбудить целый мир!</p>
        <p>Пусть в новом году будет больше тепла, смелых идей и людей, с которыми можно создавать удивительное!</p>
        <h2>С Новым годом, Frontend Universe!</h2>
      </div>}
    </div>
    <aside className="exploration-sidebar" aria-label="Управление и находки">
      <div id="camera-help" className="controls-help">
        <h2>Присмотритесь</h2>
        <p className="search-intro">{!ready ? 'Управление станет доступно после загрузки сцены.' : mode === 'playing' ? 'Город поднимается к звёздам. Управление вернётся после превращения.' : mode === 'festive' ? 'Праздничный мир открыт для исследования.' : count === 0 ? openingHint : 'Продолжайте исследовать город.'}</p>
        {ready && mode !== 'playing' && <dl>
          <div><dt>Мышь</dt><dd>Тяните — обзор<br />Колесо — масштаб<br />Клик — исследовать деталь</dd></div>
          <div><dt>Клавиатура</dt><dd>Tab / Shift+Tab — фокус<br />← → — вращение<br />↑ ↓ — наклон<br />+ / − — масштаб</dd></div>
          <div><dt>Касание</dt><dd>Один палец — обзор<br />Два — масштаб<br />Тап — исследовать деталь</dd></div>
        </dl>}
      </div>
      <div className="progress"><span>Найдено секретов:</span><p aria-label={`Найдено секретов: ${count} из ${hintCandidates.length}`}>{count} из {hintCandidates.length}</p></div>
      <SearchHint {...hint} buttonRef={hintButton} />
      <button className="sound-toggle" type="button" aria-pressed={progress.soundEnabled} onClick={awakening.toggleSound}>Звук: {progress.soundEnabled ? 'включён' : 'выключен'}</button>
      <div className="game-controls">
        {ready && mode === 'playing' && <button ref={skipButton} type="button" aria-label="Пропустить финал" onClick={() => finale.skip(run)}>Пропустить</button>}
        {ready && mode === 'festive' && <button ref={replayButton} type="button" onClick={replay}>Повторить финал</button>}
        {ready && mode !== 'playing' && <button ref={resetButton} type="button" onClick={requestReset}>Начать заново</button>}
        <p role="status" aria-live="polite">{phase}</p>
      </div>
      {status && <p className="storage-status" role="status">{status}</p>}
      <p className="selection" role="status" aria-live="polite" aria-atomic="true">{mode !== 'festive' && discoveryName ? `Найден секрет: ${discoveryName}. ${count} из ${hintCandidates.length}.` : ''}</p>
    </aside>
    {resetOpen && <ConfirmDialog title="Начать заново?" description="Все найденные секреты будут сброшены, и город вернётся в исходное состояние. Настройка звука сохранится." confirmLabel="Сбросить прогресс" onCancel={cancelReset} onConfirm={reset} />}
  </section>
}
