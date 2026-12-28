import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, Group, MeshStandardMaterial, PointLight, CatmullRomCurve3, Float32BufferAttribute, BufferGeometry, Shape, SRGBColorSpace, Vector3 } from 'three'
import { SoftBox, Beam } from './ArtParts'
import { artAnchors } from '../../model/art-layout'
import type { LightLevel } from '../../model/art-runtime'
import { BakeryDisplay, BakerySideDoor } from './TownSecrets'
import type { Point } from '../../model/layout'

const snow = '#d7e3ed', timber = '#55464d', trim = '#76606a'

// Одна связная закрытая поверхность снежной шапки вместо набора белых шаров.
function roofSnow() {
  const cols = 36, rows = 24, points: number[] = [], indices: number[] = []
  for (let layer = 0; layer < 2; layer++) {
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols * 2 - 1, v = j / rows * 2 - 1
      const x = u * (1.68 + .025 * Math.sin(v * 8 + 1)), z = v * (1.41 + .025 * Math.sin(u * 7))
      const ridge = 2.03 + .94 * Math.pow(Math.max(0, 1 - Math.abs(u)), .82)
      const lumps = .025 * Math.sin(u * 19 + v * 3) + .022 * Math.cos(v * 16 - u * 5)
      const drape = -.07 * Math.pow(Math.abs(v), 10) - .07 * Math.pow(Math.abs(u), 12)
      points.push(x, ridge + drape + (layer ? -.045 : .13 + lumps), z)
    }
  }
  const stride = cols + 1, count = stride * (rows + 1)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * stride + i, b = a + 1, c = a + stride, d = c + 1
    indices.push(a, c, b, b, c, d, a + count, b + count, c + count, b + count, d + count, c + count)
  }
  const edge: number[] = []
  for (let i = 0; i <= cols; i++) edge.push(i)
  for (let j = 1; j <= rows; j++) edge.push(j * stride + cols)
  for (let i = cols - 1; i >= 0; i--) edge.push(rows * stride + i)
  for (let j = rows - 1; j > 0; j--) edge.push(j * stride)
  for (let i = 0; i < edge.length; i++) {
    const a = edge[i], b = edge[(i + 1) % edge.length]
    indices.push(a, b, a + count, b, b + count, a + count)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3)); geometry.setIndex(indices); geometry.computeVertexNormals()
  return geometry
}

function outline(points: [number, number][]) {
  const s = new Shape(); points.forEach(([x, y], i) => { if (i) s.lineTo(x, y); else s.moveTo(x, y) }); s.closePath(); return s
}

function WindowFrame({ at, rotation = 0, festive, level, fireLevel }: { fireLevel?:LightLevel;at: Point; rotation?: number; festive: boolean;level?:LightLevel }) {
  const mat=useRef<MeshStandardMaterial>(null),flame=useRef<Group>(null)
  useFrame(()=>{if(flame.current&&fireLevel){const t=fireLevel.current;flame.current.visible=t>0;flame.current.scale.set(1,Math.max(.01,t),1)}})
  const colors=useMemo(()=>[new Color('#273c58'),new Color('#edb76c')],[])
  useFrame(()=>{if(mat.current&&level){const v=level.current;mat.current.color.lerpColors(colors[0],colors[1],v);mat.current.emissive.set('#ffae45');mat.current.emissiveIntensity=v*.9}})
  return <group position={at} rotation={[0, rotation, 0]}>
    <SoftBox at={[0, 0, -.015]} size={[.66, .76, .13]} color={timber} />
    <mesh position={[0, 0, .058]} name="house-window-glass"><planeGeometry args={[.48, .57]} /><meshStandardMaterial ref={mat} color={festive ? '#edb76c' : '#273c58'} emissive={festive ? '#ffae45' : '#294366'} emissiveIntensity={festive ? .9 : .08} roughness={.35} /></mesh>
    {fireLevel&&<group ref={flame} position={[-.11,-.16,.071]} visible={false} userData={{pickThrough:true}}>{[-.025,.025].map((x,i)=><mesh key={x} position={[x,.025,0]} scale={[.035,.09+i*.025,.012]}><sphereGeometry args={[1,8,6]}/><meshStandardMaterial color="#ffca7b" emissive="#ff8c35" emissiveIntensity={2}/></mesh>)}</group>}
    <SoftBox at={[0, 0, .095]} size={[.045, .62, .05]} color={trim} radius={.01} />
    <SoftBox at={[0, -.02, .095]} size={[.52, .04, .05]} color={trim} radius={.01} />
    <SoftBox at={[0, -.4, .08]} size={[.82, .13, .26]} color={trim} />
    <SoftBox at={[-.025, -.32, .09]} size={[.8, .1, .27]} color={snow} />
    {[-1, 1].map(side => <group key={side} position={[side * .43, .01, -.02]} rotation={[0, side * .14, 0]}>
      <SoftBox at={[0, 0, 0]} size={[.18, .66, .08]} color="#79505b" radius={.025} />
      {[-.18, .18].map(y => <SoftBox key={y} at={[0, y, .045]} size={[.19, .035, .035]} color={timber} radius={.008} />)}
    </group>)}
  </group>
}

function KeeperSign({ festive, level }: { festive: boolean; level?:LightLevel }) {
  const material=useRef<MeshStandardMaterial>(null)
  useFrame(()=>{if(material.current&&level)material.current.emissiveIntensity=level.current*1.35})
  // Отдельная маска подсветки: золотятся буквы и рамка, фон остаётся тёмным.
  const [texture,emission] = useMemo(() => {
    const paint = (glow:boolean) => {
      const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 256
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = glow ? '#000000' : '#283440'; ctx.fillRect(0, 0, 2048, 256)
      ctx.strokeStyle = glow ? '#c8c8c8' : '#b7a080'; ctx.lineWidth = 8; ctx.strokeRect(22, 20, 2004, 216)
      ctx.font = '158px Georgia'; ctx.fillStyle = glow ? '#ffffff' : '#eee0bd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('Frontend Universe', 1024, 132, 1950)
      const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; return t
    }
    return [paint(false),paint(true)]
  }, [])
  useEffect(() => () => {texture.dispose();emission.dispose()}, [texture,emission])
  return <group position={artAnchors.keeper.sign}>
    {[-.93, .93].map(x => <Beam key={x} from={[x, .1, 0]} to={[x, .3, -.08]} width={.045} color="#a18c6a" />)}
    <SoftBox at={[0, 0, 0]} size={[2.26, .31, .12]} color={timber} />
    <mesh position={[0, 0, .066]} name="keeper-sign" userData={{text:'Frontend Universe'}}><planeGeometry args={[2.15, .269]} /><meshStandardMaterial ref={material} map={texture} emissiveMap={emission} emissive="#ffc46d" emissiveIntensity={festive ? 1.35 : 0} roughness={.8} /></mesh>
  </group>
}

function StudyGarland({level,side=1}:{level?:LightLevel;side?:number}) {
  const root=useRef<Group>(null)
  useFrame(()=>{if(root.current&&level)root.current.traverse(o=>{if(o.userData.bulb!==undefined){const v=Math.max(0,Math.min(1,level.current*1.6-o.userData.bulb*.6));(o as import('three').Mesh<import('three').BufferGeometry,MeshStandardMaterial>).material.emissiveIntensity=v*1.8}})})
  const cable = useMemo(() => new CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => {
    const t = i / 32; return new Vector3(-1.3 + t * 2.6, 2.17 - .08 * Math.sin(t * Math.PI), side*1.35)
  })), [side])
  return <group ref={root} name="keeper-study-garland">
    <mesh><tubeGeometry args={[cable, 40, .008, 5, false]} /><meshStandardMaterial color="#736957" roughness={.8} /></mesh>
    {[-1.3, 1.3].map(x => <mesh key={x} position={[x, 2.17, side*1.35]}><sphereGeometry args={[.023, 8, 6]} /><meshStandardMaterial color="#ab9470" metalness={.4} roughness={.6} /></mesh>)}
    {Array.from({ length: 17 }, (_, i) => {
      const p = cable.getPoint(i / 16); p.y -= .025
      return <mesh key={i} position={p} userData={{bulb:i/16}}><sphereGeometry args={[.033, 8, 6]} /><meshStandardMaterial color={i % 4 ? '#ffd78c' : '#d27d8f'} emissive={i % 4 ? '#ffb854' : '#c9597c'} emissiveIntensity={1.3} /></mesh>
    })}
  </group>
}

export function KeeperLantern({ festive = false, position = [-1.8, 0, 1.6], glowing = festive, showSwitch = true, level, echo }: { echo?:LightLevel;festive?: boolean; position?: Point; glowing?: boolean; showSwitch?: boolean; level?:LightLevel }) {
  const bulb=useRef<MeshStandardMaterial>(null),light=useRef<PointLight>(null),lever=useRef<Group>(null)
  const colors=useMemo(()=>[new Color('#68788b'),new Color('#ffda92')],[])
  useFrame(()=>{
    if(!level)return
    const v=level.current
    if(bulb.current){bulb.current.emissiveIntensity=v*2*(1+.35*Math.abs(echo?.current??0));bulb.current.color.lerpColors(colors[0],colors[1],v)}
    if(light.current)light.current.intensity=v*4*(1+.25*Math.abs(echo?.current??0))
    if(lever.current)lever.current.rotation.x=.3-v*.6
  })
  return <group position={position} name="keeper-study-lantern" userData={{ glowing }}>
    <SoftBox at={[0, .14, 0]} size={[.35, .28, .35]} color="#606372" />
    <mesh position={[0, 1.02, 0]} castShadow><cylinderGeometry args={[.04, .065, 1.65, 12]} /><meshStandardMaterial color="#3d475c" roughness={.55} metalness={.35} /></mesh>
    <mesh position={[0, 1.93, 0]} name="lantern-bulb"><sphereGeometry args={[.18, 12, 8]} /><meshStandardMaterial ref={bulb} color={glowing ? '#ffda92' : '#68788b'} emissive="#ffaf44" emissiveIntensity={glowing ? (festive ? 2 : .8) : 0} transparent opacity={.88} /></mesh>
    {[-1, 1].flatMap(x => [-1, 1].map(z => <Beam key={`${x}-${z}`} from={[x * .14, 1.72, z * .14]} to={[x * .19, 2.12, z * .19]} width={.028} color="#455169" />))}
    <SoftBox at={[0, 1.71, 0]} size={[.37, .08, .37]} color="#455169" radius={.025} />
    <mesh position={[0, 2.17, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[.35, .18, 4]} /><meshStandardMaterial color={snow} roughness={.95} /></mesh>
    <mesh position={[0, 2.32, 0]}><sphereGeometry args={[.047, 12, 8]} /><meshStandardMaterial color="#465268" /></mesh>
    {showSwitch && <group position={artAnchors['lamp-0'].switch} userData={{ secretId: 'lamp-switch' }}><SoftBox at={[0, -.02, -.08]} size={[.17, .24, .12]} color="#a17d6a" radius={.025} />
    <group ref={lever} rotation={[festive ? -.3 : .3, 0, 0]}><SoftBox at={[0, 0, 0]} size={[.06, .13, .08]} color="#dbc6a0" radius={.015} /></group></group>}
    <pointLight ref={light} name="lantern-light" position={[0, 1.92, .1]} color="#ffba69" intensity={glowing ? (festive ? 4 : 1.5) : 0} distance={4} decay={2} />
  </group>
}

export function KeeperHouse({ festive = false, variant = 'keeper', ground = true, lantern = true, shuttersOpen = false, signFestive = festive, signLevel, festiveLevel, windowLevel, shuttersLevel, fireLevel }: { fireLevel?:LightLevel;shuttersLevel?:LightLevel;windowLevel?:LightLevel;festiveLevel?:LightLevel;signFestive?:boolean;signLevel?:LightLevel; festive?: boolean; variant?: 'keeper' | 'first-house' | 'bakery'; ground?: boolean; lantern?: boolean; shuttersOpen?: boolean }) {
  const roof = useMemo(roofSnow, [])
  const wall = useMemo(() => outline([[-1.2, .28], [1.2, .28], [1.2, 1.96], [0, 2.89], [-1.2, 1.96]]), [])
  const roofForm = useMemo(() => outline([[-1.58, 1.97], [0, 2.99], [1.58, 1.97], [1.58, 1.82], [0, 2.83], [-1.58, 1.82]]), [])
  const door = useMemo(() => { const s = new Shape(); s.moveTo(-.31, 0); s.lineTo(.31, 0); s.lineTo(.31, .84); s.absarc(0, .84, .31, 0, Math.PI, false); s.closePath(); return s }, [])
  useEffect(() => () => roof.dispose(), [roof])
  return <group name="keeper-art-sample">
    {ground && <group><mesh position={[0, -.13, 0]} scale={[2.85, .36, 2.5]} receiveShadow><sphereGeometry args={[1, 48, 20]} /><meshStandardMaterial color="#6e7c91" roughness={1} /></mesh>
    <mesh position={[0, -.005, 0]} scale={[2.87, .25, 2.52]} receiveShadow><sphereGeometry args={[1, 48, 20]} /><meshStandardMaterial color={snow} roughness={.98} /></mesh>
    </group>}
    <SoftBox at={[0, .21, 0]} size={[2.53, .42, 2.17]} color="#6d6c7a" radius={.1} />
    {[-1, 1].map(side => <group key={side}>
      {Array.from({ length: 7 }, (_, i) => <SoftBox key={i} at={[-1.08 + i * .36, .25, side * 1.09]} size={[.32, .24 + (i % 3) * .02, .17]} color={i % 2 ? '#8b8790' : '#777580'} />)}
      {Array.from({ length: 5 }, (_, i) => <SoftBox key={i} at={[side * 1.25, .25, -.87 + i * .43]} size={[.15, .25, .38]} color={i % 2 ? '#8b8790' : '#777580'} />)}
    </group>)}
    <mesh position={[0, 0, -1.02]} castShadow receiveShadow><extrudeGeometry args={[wall, { depth: 2.04, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2, steps: 1 }]} /><meshStandardMaterial color={variant === 'bakery' ? '#b2939a' : variant === 'first-house' ? '#8695ab' : '#a69b98'} roughness={.96} /></mesh>
    {[-1, 1].map(side => <group key={side}>
      {[-1.19, 1.19].map(x => <SoftBox key={x} at={[x, 1.12, side * 1.07]} size={[.15, 1.67, .16]} color={timber} />)}
      <SoftBox at={[0, .48, side * 1.08]} size={[2.44, .12, .14]} color={timber} />
      <SoftBox at={[0, 1.98, side * 1.07]} size={[2.46, .14, .18]} color={timber} />
      <Beam from={[-1.17, 2.02, side * 1.08]} to={[0, 2.89, side * 1.08]} width={.16} />
      <Beam from={[0, 2.89, side * 1.08]} to={[1.17, 2.02, side * 1.08]} width={.16} />
      <Beam from={[0, 2.05, side * 1.09]} to={[0, 2.82, side * 1.09]} width={.1} />
      <SoftBox at={[side * 1.25, 1.96, 0]} size={[.14, .14, 2.1]} color={timber} />
    </group>)}
    <mesh position={[0, 0, -1.31]} castShadow><extrudeGeometry args={[roofForm, { depth: 2.62, bevelEnabled: true, bevelSize: .025, bevelThickness: .035, bevelSegments: 2, steps: 1 }]} /><meshStandardMaterial color="#604b5b" roughness={.9} /></mesh>
    <mesh geometry={roof} castShadow receiveShadow><meshStandardMaterial color={snow} roughness={.93} /></mesh>
    <SoftBox at={[-.7, 2.82, -.52]} size={[.46, 1.02, .48]} color="#777583" radius={.055} />
    {[2.57, 2.8, 3.03, 3.24].map((y, i) => <SoftBox key={y} at={[-.7, y, -.52]} size={[.48, .04, .5]} color={i % 2 ? '#99919b' : '#928c96'} radius={.01} />)}
    <SoftBox at={[-.7, 3.34, -.52]} size={[.65, .19, .65]} color={snow} radius={.08} />
    <SoftBox at={[-.7, 3.44, -.52]} size={[.24, .035, .24]} color="#4a4b60" radius={.012} />
    {variant === 'bakery' ? <BakeryDisplay active={shuttersOpen} level={shuttersLevel} /> : <WindowFrame at={[-.72, 1.1, 1.1]} fireLevel={fireLevel} festive={festive} level={windowLevel??festiveLevel} />}
    <WindowFrame at={[1.26, 1.12, -.3]} rotation={Math.PI / 2} festive={festive} level={windowLevel??festiveLevel} />
    <WindowFrame at={[-1.26, 1.12, -.25]} rotation={-Math.PI / 2} festive={festive} level={windowLevel??festiveLevel} />
    <WindowFrame at={[.62, 1.1, -1.1]} rotation={Math.PI} festive={festive} level={windowLevel??festiveLevel} />
    <WindowFrame at={[-.62, 1.1, -1.1]} rotation={Math.PI} festive={festive} level={windowLevel??festiveLevel} />
    <group position={[.5, .37, 1.09]}>
      <mesh position={[0, 0, .01]} castShadow><extrudeGeometry args={[door, { depth: .1, bevelEnabled: true, bevelSize: .045, bevelThickness: .04, bevelSegments: 3 }]} /><meshStandardMaterial color={timber} roughness={.85} /></mesh>
      <mesh position={[0, .04, .13]} scale={[.82, .93, .2]}><extrudeGeometry args={[door, { depth: .04, bevelEnabled: false }]} /><meshStandardMaterial color="#704653" roughness={.83} /></mesh>
      {[-.16, 0, .16].map(x => <SoftBox key={x} at={[x, .49, .151]} size={[.009, .8, .012]} color="#503940" radius={.003} />)}
      <mesh position={[.18, .52, .18]}><torusGeometry args={[.05, .012, 8, 18]} /><meshStandardMaterial color="#b99b63" metalness={.7} roughness={.4} /></mesh>
      <SoftBox at={[0, .18, .17]} size={[.4, .045, .035]} color="#4b4b58" radius={.01} />
    </group>
    <SoftBox at={[.5, .19, 1.47]} size={[1, .32, .5]} color="#8a8792" radius={.08} />
    <SoftBox at={[.5, .09, 1.8]} size={[1.13, .16, .45]} color="#777b89" radius={.06} />
    <SoftBox at={[.51, .36, 1.42]} size={[1.02, .08, .48]} color={snow} radius={.035} />
    {variant === 'keeper' && <KeeperSign festive={signFestive} level={signLevel} />}
    {lantern && <KeeperLantern festive={festive} level={festiveLevel} />}
    {variant === 'bakery' && <BakerySideDoor />}
    {[-1, 1].map(side => <group key={side} position={[side * 1.5, .12, -.85]}>
      {[0, 1, 2, 3].map(i => <group key={i} position={[Math.sin(i * 2) * .16, i % 2 * .12, Math.cos(i * 2) * .18]}>
        <mesh scale={[.25, .25, .25]} castShadow><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#495d64" roughness={1} /></mesh>
        <mesh position={[0, .15, .02]} scale={[.25, .12, .24]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={snow} roughness={1} /></mesh>
        <mesh position={[.13, .04, .18]}><sphereGeometry args={[.035, 8, 6]} /><meshStandardMaterial color="#8d4258" roughness={.7} /></mesh>
      </group>)}
    </group>)}
    {[0, 1, 2].map(i => <SoftBox key={i} at={[.45 - i * .1, .085, 2.06 + i * .18]} size={[.46, .06, .2]} color="#a7abb7" radius={.025} rotation={[0, i * .13, 0]} />)}
    {(festive||festiveLevel)&&[-1,1].map(side=><StudyGarland key={side} side={side} level={festiveLevel}/>)}
  </group>
}
