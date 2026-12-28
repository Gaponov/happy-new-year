import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, AmbientLight, DirectionalLight, Group } from 'three'
import type { CelebrationSource } from '../../model/celebration'
import type { SecretId } from '../../model/layout'
import { artSecretPosition } from '../../model/art-layout'
import { awakeningLevel, createArtLighting, createReactionLevels, reactionLevel, echoLevel, echoDuration, type ReactionEcho, type ReactionStarts } from '../../model/art-runtime'
import { secretIds } from '../../../../shared/config/secrets/index.ts'
import { ArtCelebration } from './ArtCelebration'
import { ArtTown } from './ArtTown'
import { WinterAtmosphere } from './WinterAtmosphere'

// Камерно-ориентированный ореол: свет постепенно растворяется на краях,
// не рисует поверхность сферы и не перекрывает геометрию тайника.
const selectionVertex = `varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 center = modelViewMatrix * vec4(0., 0., 0., 1.);
  center.xy += position.xy;
  gl_Position = projectionMatrix * center;
}`
const selectionFragment = `varying vec2 vUv;
uniform float strength;
void main() {
  float radius = length(vUv - .5) * 2.;
  float glow = pow(max(0., 1. - radius * radius), 3.);
  gl_FragColor = vec4(1., .72, .36, glow * strength);
}`
function SelectionGlow({id,reduced}:{id:SecretId;reduced:boolean}){
  const started=useRef(performance.now())
  const uniforms=useMemo(()=>({strength:{value:.48}}),[])
  const {invalidate}=useThree()
  useFrame(()=>{
    const elapsed=performance.now()-started.current
    uniforms.strength.value=.48*(reduced?1:1-Math.max(0,Math.min(1,(elapsed-120)/720)))
    if(!reduced&&elapsed<840&&!document.hidden)invalidate()
  })
  return <mesh name="selection-feedback" position={artSecretPosition(id)} userData={{pickThrough:true}} raycast={()=>{}}>
    <planeGeometry args={[.92,.92]}/>
    <shaderMaterial vertexShader={selectionVertex} fragmentShader={selectionFragment} uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending}/>
  </mesh>
}

export type TownViewProps={active:SecretId|null;awakened?:boolean;startedAt?:number|null;celebration?:CelebrationSource;foundSecrets?:readonly SecretId[];startedAtBySecret?:ReactionStarts;previewAll?:boolean;echo?:ReactionEcho|null}
export function LivingArtTown({active,awakened=false,startedAt=null,celebration,foundSecrets,startedAtBySecret,previewAll=foundSecrets===undefined,echo}:TownViewProps){
  const {invalidate}=useThree()
  const lighting=useMemo(createArtLighting,[])
  const local=useMemo(createReactionLevels,[])
  const found=foundSecrets??(awakened?['lamp-switch' as const]:[])
  const has=(id:SecretId)=>found.includes(id)
  const root=useRef<Group>(null),ambient=useRef<AmbientLight>(null),moon=useRef<DirectionalLight>(null),warm=useRef<DirectionalLight>(null)
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [festive,setFestive]=useState(false)
  const shadowSignature=useRef('')
  // Направленный свет и его камера неподвижны. Обзор не меняет тени.
  // Коммит геометрии, локальная реакция, эхо и движение финала меняют.
  useLayoutEffect(()=>{
    if(moon.current){moon.current.shadow.autoUpdate=false;moon.current.shadow.needsUpdate=true}
    invalidate()
  },[foundSecrets,festive,previewAll,active,invalidate])
  useEffect(()=>{
    const query=window.matchMedia('(prefers-reduced-motion: reduce)'),change=()=>{setReduced(query.matches);invalidate()}
    query.addEventListener('change',change);return()=>query.removeEventListener('change',change)
  },[invalidate])
  useEffect(()=>{invalidate()},[awakened,startedAt,foundSecrets,startedAtBySecret,previewAll,echo,active,invalidate])
  useFrame(()=>{
    const v=celebration?.current,decorations=v?.active?v.decorations:0
    const now=Date.now()
    const starts=startedAtBySecret??(startedAt===null?{}:{'lamp-switch':startedAt})
    for(const id of secretIds){
      const preparing=v?.preparation!==undefined && artSecretPosition(id).every((n,i)=>n===v.source[i])
      const reactionNow=preparing && starts[id]!==undefined ? starts[id]!+v!.preparation! : now
      const t=reactionLevel(id,has(id),starts[id],reactionNow,reduced||!!v?.active)
      local[id].current=has(id)?Math.max(local[id].current,t):0
      lighting.reactions[id].current=Math.max(local[id].current,previewAll?decorations:0)
      lighting.echoes[id].current=echo?.id===id&&has(id)?echoLevel(echo.startedAt,now,reduced):0
    }
    const lampStart=starts['lamp-switch']??null
    const lampNow=v?.preparation!==undefined&&artSecretPosition('lamp-switch').every((n,i)=>n===v.source[i])&&lampStart!==null?lampStart+v.preparation:now
    const level=(i:number)=>Math.max(awakeningLevel(has('lamp-switch'),local['lamp-switch'].current===1?null:lampStart,lampNow,i,reduced),previewAll&&v?.active?Math.max(0,Math.min(1,(v.wave-i*.12)*2.1)):0)*(v?.dim??1)
    lighting.keeperDecorations.current=Math.max(lighting.reactions.weathercock.current,decorations)
    lighting.keeperWindows.current=lighting.keeperDecorations.current*(v?.dim??1)
    lighting.firstHouseDecorations.current=Math.max(lighting.reactions.woodpile.current,decorations)
    lighting.firstHouseWindows.current=lighting.firstHouseDecorations.current*(v?.dim??1)
    lighting.bakeryDecorations.current=Math.max(lighting.reactions['bakery-bell'].current,decorations)
    lighting.bakeryWindows.current=lighting.bakeryDecorations.current*(v?.dim??1)
    lighting.lamps.forEach((p,i)=>{p.current=level(i)})
    lighting.keeperSign.current=lighting.keeperWindows.current;lighting.arch.current=Math.max(level(4),decorations)
    lighting.decorations.current=decorations;lighting.tree.current=decorations;lighting.star.current=v?.active?v.star:0;lighting.islands.current=v?.active?v.islands:0
    const ready=!!v?.active&&v.decorations>.35
    if(ready!==festive)setFestive(ready)
    if(ambient.current)ambient.current.intensity=.55+decorations*.22
    if(moon.current)moon.current.intensity=(2.3+decorations*.3)*(v?.dim??1)
    if(warm.current)warm.current.intensity=decorations*1.6
    const nextShadow=JSON.stringify([lighting.decorations.current,lighting.star.current,lighting.islands.current,...secretIds.flatMap(id=>[lighting.reactions[id].current,lighting.echoes[id].current])])
    if(moon.current&&shadowSignature.current!==nextShadow){shadowSignature.current=nextShadow;moon.current.shadow.needsUpdate=true}
    const reactionComplete=secretIds.every(id=>!has(id)||local[id].current===1)
    if(root.current)root.current.userData={awakened:has('lamp-switch'),reactionComplete,festive,levels:Object.fromEntries(secretIds.map(id=>[id,local[id].current]))}
    if(!document.hidden&&(!reactionComplete||(echo&&!reduced&&now-echo.startedAt<echoDuration)))invalidate()
  },-1)
  return <group name="living-art-town" ref={root}>
    <ambientLight ref={ambient} color="#a6c4ee" intensity={.55}/>
    <directionalLight ref={moon} position={[-5,10,7]} color="#c7dcff" intensity={2.3} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-normalBias={.04}/>
    <directionalLight position={[5,5,-6]} color="#8ea8d7" intensity={1.35}/>
    <directionalLight ref={warm} position={[3,6,9]} color="#ffd5a1" intensity={0}/>
    <ArtTown festive={festive} islands={festive} lighting={lighting} foundSecrets={found} previewAll={previewAll}/>
    <WinterAtmosphere celebration={celebration}/>
    <ArtCelebration source={celebration}/>
    {active&&<SelectionGlow key={`${active}:${echo?.id===active?echo.startedAt:''}`} id={active} reduced={reduced}/>}
  </group>
}
