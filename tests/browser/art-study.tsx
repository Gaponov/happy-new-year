import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { Html, OrbitControls, RoundedBox } from '@react-three/drei'
import { CanvasTexture, Mesh, PCFShadowMap, Raycaster, SRGBColorSpace, Vector2, Vector3 } from 'three'
import { KeeperHouse } from '../../src/entities/winter-town'
import './art-study.css'

type Point = [number, number, number]
const views = ['Спереди', 'Справа', 'Сзади', 'Слева', 'Сверху', 'Близко', 'Под мостом']
const homes = [
  { name: 'Смотритель', p: [1.65, 0, 2.3] as Point, h: 1.45, w: 1.7, d: 1.5, color: '#8b8290' },
  { name: 'Первый дом', p: [-1.85, 0, -1.65] as Point, h: 1.8, w: 1.6, d: 1.6, color: '#6f809b' },
  { name: 'Пекарня', p: [-2.3, 0, 1.35] as Point, h: 1.35, w: 1.65, d: 1.5, color: '#987887' },
]
const details = [
  { id: 'lamp-switch', name: '1 · Выключатель', p: [-.45, .8, 3.1] as Point },
  { id: 'woodpile', name: '2 · Поленница', p: [-1.85, .23, -2.69] as Point },
  { id: 'bakery-bell', name: '3 · Колокольчик', p: [-3.23, .95, 1.35] as Point },
  { id: 'weathercock', name: '4 · Флюгер', p: [-1.85, 2.67, -1.65] as Point },
  { id: 'tree-plug', name: '5 · Штекер', p: [.45, .15, -.88] as Point },
  { id: 'mitten', name: '6 · Варежка', p: [1.4, .18, -3.4] as Point },
  { id: 'frozen-bell', name: '7 · Колокольчик под мостом', p: [3.15, .24, -1.2] as Point },
]

function BlockSign({ at, text, width }: { at: Point; text: string; width: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 256
    const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#283440'; ctx.fillRect(0, 0, 2048, 256)
    ctx.fillStyle = '#eee0bd'; ctx.font = '82px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 1024, 128)
    const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; return t
  }, [text])
  useEffect(() => () => texture.dispose(), [texture])
  return <mesh position={at}><planeGeometry args={[width, width / 8]} /><meshStandardMaterial map={texture} /></mesh>
}
function Blockout() {
  return <group name="composition-blockout">
    <mesh position={[0, -.5, 0]} receiveShadow><cylinderGeometry args={[4.8, 3.5, .95, 48]} /><meshStandardMaterial color="#465976" /></mesh>
    <mesh position={[0, -.04, 0]} receiveShadow><cylinderGeometry args={[4.85, 4.8, .14, 48]} /><meshStandardMaterial color="#b9ccdf" /></mesh>
    <mesh position={[-.45, .04, 1.2]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.15, 32]} /><meshStandardMaterial color="#8b9caf" /></mesh>
    {homes.map(h => <group key={h.name} position={h.p} name={h.name}>
      <RoundedBox args={[h.w, h.h, h.d]} position={[0, h.h / 2, 0]} radius={.07} smoothness={2}><meshStandardMaterial color={h.color} /></RoundedBox>
      <mesh position={[0, h.h + .27, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, h.d / h.w]}><coneGeometry args={[h.w * .83, .64, 4]} /><meshStandardMaterial color="#dfebf7" /></mesh>
    </group>)}
    <group position={[.45, 0, .2]}>
      {[0, 1, 2].map(i => <mesh key={i} position={[0, .75 + i * .63, 0]}><coneGeometry args={[1.03 - i * .25, 1.45, 12]} /><meshStandardMaterial color="#426b70" /></mesh>)}
    </group>
    <mesh position={[3.15, .025, -1.1]}><boxGeometry args={[.68, .035, 5.2]} /><meshStandardMaterial color="#6e9cb5" /></mesh>
    <group name="bridge">
      <mesh position={[3.15, .66, -1.2]}><boxGeometry args={[1.65, .12, .75]} /><meshStandardMaterial color="#8d93a3" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[3.15, .94, -1.2 + s * .36]}><boxGeometry args={[1.65, .07, .065]} /><meshStandardMaterial color="#a2b3c5" /></mesh>)}
    </group>
    <mesh position={[1.4, .02, -3.5]} scale={[.65, .18, .45]}><sphereGeometry args={[1, 16, 8]} /><meshStandardMaterial color="#e0eaf3" /></mesh>
    <group name="arch">
      {[-1, 1].map(s => <mesh key={s} position={[.3 + s * .9, .8, 3.8]}><boxGeometry args={[.12, 1.6, .12]} /><meshStandardMaterial color="#776e7d" /></mesh>)}
      <mesh position={[.3, 1.65, 3.8]}><boxGeometry args={[2, .28, .12]} /><meshStandardMaterial color="#91849a" /></mesh>
    </group>
    <BlockSign at={[.3, 1.65, 3.87]} text="Frontend Universe" width={2} />
    <BlockSign at={[1.65, 1.25, 3.07]} text={'ДИТ "Сервисы" и безопасности'} width={1.7} />
    <mesh position={[-.45, .95, 2.96]} name="lamp-post"><boxGeometry args={[.12, 1.9, .12]} /><meshStandardMaterial color="#53596d" /></mesh>
    <mesh position={[-.45, 1.95, 2.96]}><sphereGeometry args={[.17, 12, 8]} /><meshStandardMaterial color="#e4c28b" emissive="#ffb34e" emissiveIntensity={.5} /></mesh>
    {details.map((d, i) => <mesh name={d.id} key={d.id} position={d.p} userData={{ marker: true }}>
      <sphereGeometry args={[.13, 16, 12]} /><meshStandardMaterial color={i === 0 ? '#ffd28c' : '#c98797'} emissive={i === 0 ? '#ffb34e' : '#000000'} emissiveIntensity={.5} />
      <Html center position={[0, .22, 0]} style={{font:'12px system-ui', color:'#ffe0b6', background:'#18263b', borderRadius:12, padding:'2px 6px', pointerEvents:'none'}}>{i + 1}</Html>
    </mesh>)}
  </group>
}

type StudySettings = { mode: 'house' | 'blockout'; view: number; festive: boolean }
function Rig({ settings, onReport }: { settings: StudySettings; onReport: (value: string) => void }) {
  const { camera, controls, size, gl, scene, invalidate } = useThree()
  useEffect(() => {
    if (!controls) return
    const target = new Vector3(0, settings.mode === 'house' ? 1.35 : .65, 0)
    const angle = [.5, Math.PI / 2, Math.PI, -Math.PI / 2, 0, .25, 0][settings.view]
    const top = settings.view === 4, close = settings.view === 5
    const radius = settings.mode === 'house' ? 10 : 16
    camera.position.set(Math.sin(angle) * radius, top ? 22 : radius * (settings.view === 6 ? .24 : .62), Math.cos(angle) * radius)
    if (top) camera.position.z = .001
    const control = controls as unknown as { target: Vector3; update: () => void }
    control.target.copy(target)
    const ortho = camera as import('three').OrthographicCamera
    ortho.zoom = Math.min(size.width / (settings.mode === 'house' ? (close ? 4.4 : 7.5) : 14), size.height / (settings.mode === 'house' ? (close ? 3.8 : 6) : 12))
    ortho.updateProjectionMatrix(); control.update(); invalidate()
  }, [settings.mode, settings.view, camera, controls, size, invalidate])
  useEffect(() => {
    const button = document.querySelector<HTMLButtonElement>('#study-measure')!
    button.onclick = async () => {
      button.disabled = true
      const start = gl.info.render.frame, frames: number[] = []; let last: number | null = null
      await new Promise<void>(resolve => {
        const begin = performance.now()
        const tick = (now: number) => {
          if (last !== null) frames.push(now - last); last = now
          if (now - begin < 1200) requestAnimationFrame(tick); else resolve()
        }; requestAnimationFrame(tick)
      })
      frames.sort((a, b) => a - b)
      onReport(JSON.stringify({ browser: navigator.userAgent, viewport: [innerWidth, innerHeight], canvas: size, dpr: devicePixelRatio,
        settings, hidden: document.hidden, calls: gl.info.render.calls, triangles: gl.info.render.triangles, ...gl.info.memory,
        renderedFrames: gl.info.render.frame - start, rafMedianMs: frames[Math.floor(frames.length / 2)], rafP95Ms: frames[Math.floor(frames.length * .95)] }, null, 2))
      button.disabled = false
    }
    return () => { button.onclick = null }
  }, [gl, size, settings, onReport])
  useEffect(() => {
    if (settings.mode !== 'blockout') { document.querySelector('#visibility')!.textContent = ''; return }
    // Проверяем фактические лучи в макете, а не угадываем видимость по схеме.
    camera.updateMatrixWorld(true); scene.updateMatrixWorld(true)
    const result = details.map(d => {
      const p = new Vector3(...d.p).project(camera)
      const ray = new Raycaster(); ray.setFromCamera(new Vector2(p.x, p.y), camera)
      const hits = ray.intersectObjects(scene.children, true).filter(h => h.object instanceof Mesh && h.object.visible)
      return { id: d.id, visible: hits[0]?.object.name === d.id, first: hits[0]?.object.name || hits[0]?.object.parent?.name || 'геометрия' }
    })
    document.querySelector('#visibility')!.textContent = JSON.stringify({ view: views[settings.view], result }, null, 2)
  }, [settings.mode, settings.view, camera, controls, scene])
  return null
}

function Study() {
  const [settings, setSettings] = useState<StudySettings>({mode: 'house', view: 0, festive: false})
  const [report, setReport] = useState('')
  const stage = useRef<HTMLDivElement>(null)
  return <main className="study">
    <div className="study-header"><a href="../../">Оживи зимний город</a><span>05 / секция 1</span></div>
    <section className="study-main">
      <div className="study-stage" ref={stage}>
        <div className="study-caption"><p>СОБСТВЕННАЯ ОБЪЁМНАЯ МОДЕЛЬ</p><h1>{settings.mode === 'house' ? 'Домик смотрителя' : 'Композиция острова'}</h1><span>{settings.festive ? 'Праздничное освещение' : 'Серебристая зимняя ночь'}</span></div>
        <Canvas shadows={{ type: PCFShadowMap }} frameloop="demand" orthographic dpr={[1, 2]} camera={{position:[5, 6, 10], zoom:100, near:.1, far:80}}>
          <ambientLight intensity={settings.festive ? .6 : .42} color="#9ebbf1" />
          <directionalLight position={[-3, 8, 5]} intensity={settings.festive ? 2.8 : 2.5} color="#c2d6ff" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-normalBias={.035} />
          <directionalLight position={[5, 3, -6]} intensity={1.3} color="#8fa4df" />
          {settings.festive && <directionalLight position={[1, 4, 6]} intensity={1.8} color="#ffcc8f" />}
          {settings.mode === 'house' ? <KeeperHouse festive={settings.festive} /> : <Blockout />}
          <OrbitControls makeDefault enablePan={false} minPolarAngle={0} maxPolarAngle={Math.PI * .45} />
          <Rig settings={settings} onReport={setReport} />
        </Canvas>
        <div className="study-views">{views.map((v, i) => i === 6 && settings.mode === 'house' ? null : <button key={v} aria-pressed={settings.view === i} onClick={() => setSettings(s => ({...s, view: i}))}>{v}</button>)}</div>
      </div>
      <aside className="study-aside">
        <p className="eyebrow">НАПРАВЛЕНИЕ</p><h2>Игрушечный мир.<br/>Настоящий объём.</h2>
        <figure><img src="../../planning/references/mysterious-winter-island-concept.png" alt="Согласованный референс таинственного зимнего острова" /><figcaption>Сохранённый концепт · ориентир света, снега и мягких форм</figcaption></figure>
        <div className="study-switches"><button aria-pressed={settings.mode === 'house'} onClick={() => setSettings(s => ({...s, mode:'house', view:0}))}>Домик</button><button aria-pressed={settings.mode === 'blockout'} onClick={() => setSettings(s => ({...s, mode:'blockout', view:0}))}>Макет острова</button></div>
        <div className="study-switches"><button aria-pressed={!settings.festive} onClick={() => setSettings(s => ({...s, festive:false}))}>Ночь</button><button aria-pressed={settings.festive} onClick={() => setSettings(s => ({...s, festive:true}))}>Праздник</button></div>
        <p className="study-note">Объёмная крыша и снег, деревянный каркас, каменный цоколь. Потяните сцену для вращения, колесо — для приближения.</p>
        <p className="study-note">На макете розовым обозначены будущие тайники. Это схема композиции; маркеры не входят в оформление открытки.</p>
        <details><summary>Диагностика образца</summary><button id="study-measure">Измерить образец</button><pre id="study-report">{report}</pre><pre id="visibility" /></details>
      </aside>
    </section>
    <footer>Исследование художественного направления · собственная геометрия · без готовых 3D-моделей</footer>
  </main>
}
const root = createRoot(document.getElementById('root')!)
root.render(<StrictMode><Study /></StrictMode>)
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount())
