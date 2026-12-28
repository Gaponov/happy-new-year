import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { _roots, addAfterEffect } from '@react-three/fiber'
import { Box3, Mesh, MeshStandardMaterial, OrthographicCamera, Vector2, Vector3 } from 'three'
import type { ComponentRef } from 'react'
import type { OrbitControls } from '@react-three/drei'
import { Howl, Howler } from 'howler'
import { GreetingPage } from '../../src/pages/greeting'
import { LivingArtTown, artFraming, artFinaleView, artSecretBindings, artSecretPosition, type SecretId } from '../../src/entities/winter-town'
import { pickDetail } from '../../src/features/explore-island/model/picking'
import '../../src/app/styles/index.css'

const options=new URLSearchParams(location.search),native=window.localStorage
const previewKey=options.has('release-final-check')?'happy-new-year:release-final-check':options.has('safari-audio-game')?'happy-new-year:safari-audio-game':options.has('release-test')?'happy-new-year:release-test':options.has('interface-test')?'happy-new-year:interface-test':options.has('soundscape-test')?'happy-new-year:soundscape-test':options.has('human-test')?'happy-new-year:art-human-test':options.has('manual-play')?'happy-new-year:art-manual-play':options.has('manual-final')?'happy-new-year:art-manual-final':options.has('test')?'happy-new-year:art-test':'happy-new-year:art-preview'
if(options.has('reset'))native.removeItem(previewKey)
if(options.has('manual-final')&&!native.getItem(previewKey))native.setItem(previewKey,JSON.stringify({version:2,foundSecrets:artSecretBindings.map(b=>b.id).filter(id=>id!=='lamp-switch'),soundEnabled:false,finaleCompleted:false}))
if(options.has('silent')&&!native.getItem(previewKey))native.setItem(previewKey,JSON.stringify({version:1,foundSecrets:[],soundEnabled:false}))
const storage={getItem:()=>native.getItem(previewKey),setItem:(_key:string,value:string)=>native.setItem(previewKey,value),removeItem:()=>native.removeItem(previewKey)}
Object.defineProperty(window,'localStorage',{configurable:true,get(){if(options.has('denied'))throw Error('test: storage denied');return storage}})
const nativeContext=HTMLCanvasElement.prototype.getContext
let failContext=options.has('no-webgl')
if(options.has('release-test')){
  HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]){
    if(failContext&&kind.startsWith('webgl'))return null
    return Reflect.apply(nativeContext,this,[kind,...args])
  } as typeof nativeContext
}
const originalMatch=window.matchMedia.bind(window),motion=new EventTarget() as MediaQueryList
let reduced=options.has('reduced')||originalMatch('(prefers-reduced-motion: reduce)').matches
Object.defineProperties(motion,{matches:{get:()=>reduced},media:{value:'(prefers-reduced-motion: reduce)'}})
window.matchMedia=query=>query.includes('prefers-reduced-motion')?motion:originalMatch(query)
let plays=0
const playedIds:string[]=[], atmosphereIds:string[]=[]
const play=Howl.prototype.play
Howl.prototype.play=function(sprite?:string|number){const id=(this as Howl & {_src:string})._src.split('/').at(-1)!.replace(/\.wav$/,'');if(artSecretBindings.some(b=>b.id===id)){plays++;playedIds.push(id)}else atmosphereIds.push(id);return Reflect.apply(play,this,arguments)}
const framing=artFraming
let root=createRoot(document.getElementById('root')!)
const render=()=>root.render(<StrictMode><GreetingPage scene={{town:LivingArtTown,framing,finaleView:artFinaleView}}/></StrictMode>)
render()
const panel=document.createElement('details');panel.style.cssText='position:fixed;left:8px;bottom:8px;z-index:20;background:#0a182be8;color:#cddced;font:11px/1.5 monospace;padding:8px;border:1px solid #536a85;max-width:440px;max-height:44vh;overflow:auto'
panel.innerHTML='<summary>Проверка игровой сцены</summary><p>Отдельное сохранение художественного стенда.</p><button id="art-reset">Новая тестовая сессия</button> <button id="art-inspect">Обновить диагностику</button><pre id="art-report"></pre>'
if(!options.has('human-test')&&!options.has('interface-test')&&!options.has('release-test'))document.body.append(panel)
const state=()=>_roots.get(document.querySelector('canvas')!)!.store.getState()
let firstFrameMs:number|null=null
const offFirst=addAfterEffect(()=>{try{if(state().gl.info.render.frame>0){firstFrameMs=performance.now();offFirst()}}catch{/* Canvas ещё не создан. */}})
const control=()=>state().controls as ComponentRef<typeof OrbitControls>
const pose=(angle=.64,polar=1.1,zoom=1)=>{
  const s=state(),c=control();c.enableDamping=false;c.setAzimuthalAngle(angle);c.setPolarAngle(polar)
  ;(s.camera as OrthographicCamera).zoom=Math.min(s.size.width/framing.width,s.size.height/framing.height)*zoom
  s.camera.updateProjectionMatrix();c.update();c.enableDamping=true;s.invalidate()
}
const point=(id:SecretId)=>{
  const s=state();s.scene.updateMatrixWorld(true);s.camera.updateMatrixWorld(true)
  let node:import('three').Object3D|undefined
  s.scene.traverse(o=>{if(o.userData.secretId===id)node=o})
  if(!node)return null
  const box=new Box3().setFromObject(node),pts:Vector3[]=[]
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])pts.push(new Vector3(x,y,z).project(s.camera))
  const loX=Math.min(...pts.map(p=>p.x)),hiX=Math.max(...pts.map(p=>p.x)),loY=Math.min(...pts.map(p=>p.y)),hiY=Math.max(...pts.map(p=>p.y))
  for(const u of [.5,.3,.7,.15,.85])for(const v of [.5,.3,.7,.15,.85]){
    const p=new Vector2(loX+(hiX-loX)*u,loY+(hiY-loY)*v)
    if(Math.abs(p.x)>1||Math.abs(p.y)>1)continue
    if(pickDetail(s.raycaster,p,s.camera,s.scene)===id){const r=s.gl.domElement.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2,ndc:[p.x,p.y]}}
  }
  return null
}
function inspect(){
  const s=state(),lamps:number[]=[],ids:string[]=[],signs:Record<string,unknown>={}
  s.scene.traverse(o=>{
    if(o.userData.secretId)ids.push(o.userData.secretId)
    if(o.name==='lantern-bulb')lamps.push(((o as Mesh).material as MeshStandardMaterial).emissiveIntensity)
    if(o.name==='keeper-sign'||o.name==='frontend-universe-sign')signs[o.name]={...o.userData,emission:((o as Mesh).material as MeshStandardMaterial).emissiveIntensity}
  })
  const aurora=s.scene.getObjectByName('art-aurora') as Mesh<import('three').BufferGeometry,import('three').ShaderMaterial>|undefined
  const data={auroraStrength:aurora?.material.uniforms.strength.value,visual:s.scene.getObjectByName('art-celebration')?.userData,camera:{position:s.camera.position.toArray(),target:control().target.toArray(),zoom:(s.camera as OrthographicCamera).zoom/Math.min(s.size.width/framing.width,s.size.height/framing.height)},lamps,ids,signs,plays,playedIds:[...playedIds],atmosphereIds:[...atmosphereIds],snow:s.scene.getObjectByName('falling-snow')?.userData,awake:s.scene.getObjectByName('living-art-town')?.userData,progress:document.querySelector('.progress p')?.textContent,mode:document.querySelector('.island-exploration')?.getAttribute('data-finale-mode'),tap:point('lamp-switch'),points:options.has('manual-play')?Object.fromEntries(artSecretBindings.map(b=>[b.id,point(b.id)])):undefined,render:{...s.gl.info.render,...s.gl.info.memory}}
  panel.querySelector('#art-report')!.textContent=JSON.stringify(data,null,2);return data
}
panel.querySelector<HTMLButtonElement>('#art-inspect')!.onclick=inspect
panel.querySelector<HTMLButtonElement>('#art-reset')!.onclick=()=>{native.removeItem(previewKey);location.reload()}
const tap=(id:SecretId,drag=false)=>{
  const p=point(id);if(!p)throw Error(`Нет видимой части ${id}`)
  const canvas=state().gl.domElement
  for(const type of ['pointerdown',...(drag?['pointermove']:[]),'pointerup'])canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:51,clientX:p.x+(type==='pointermove'?30:0),clientY:p.y}))
}
for(const [label,angle] of [['Спереди',.64],['Справа',Math.PI/2],['Сзади',Math.PI],['Слева',-Math.PI/2]] as const){const b=document.createElement('button');b.textContent=label;b.onclick=()=>pose(angle);panel.insertBefore(b,panel.querySelector('pre'))}
function geometrySnapshot(){
 const s=state(),values:unknown[]=[]
 for(const name of ['art-town','art-celebration'])s.scene.getObjectByName(name)?.traverse(o=>{
  const mesh=o as Mesh,material=mesh.material as MeshStandardMaterial|undefined
  values.push({name:o.name,p:o.position.toArray(),s:o.scale.toArray(),r:o.rotation.toArray(),v:o.visible,m:mesh.morphTargetInfluences,e:material?.emissiveIntensity,c:material?.color?.getHex(),strength:(material as (MeshStandardMaterial & {uniforms?:{strength?:{value:number}}})|undefined)?.uniforms?.strength?.value})
 })
 return JSON.stringify(values)
}
// Снимок после реального кадра R3F, до очистки буфера WebGL браузером.
const capture=()=>new Promise<string>(resolve=>{
  const off=addAfterEffect(()=>{off();resolve(state().gl.domElement.toDataURL('image/png'))})
  state().invalidate()
})
const captureButton=document.createElement('button');captureButton.textContent='Скачать кадр сцены';captureButton.onclick=async()=>{const a=document.createElement('a');a.href=await capture();a.download=`art-scene-${document.querySelector('.island-exploration')?.getAttribute('data-finale-mode')}-${Date.now()}.png`;a.click()};panel.insertBefore(captureButton,panel.querySelector('pre'))
Object.assign(window,{artFixture:{allowContext(){failContext=false},audioInfo:()=>({groups:(Howler as any)._howls.length,playing:(Howler as any)._howls.filter((h:Howl)=>h.playing()).length}),firstFrameMs:()=>firstFrameMs,state,pose,point,tap,inspect,geometrySnapshot,capture,previewKey,finaleView:artFinaleView,bindings:artSecretBindings,position:artSecretPosition,
  unmount(){const gl=state().gl;root.unmount();return gl},
  remount(){root=createRoot(document.getElementById('root')!);render()},
  motion(value:boolean){reduced=value;motion.dispatchEvent(new Event('change'))},
  hidden(value:boolean){Object.defineProperty(document,'hidden',{configurable:true,value});document.dispatchEvent(new Event('visibilitychange'))},
}})
if(import.meta.hot)import.meta.hot.dispose(()=>{root.unmount();panel.remove();Howl.prototype.play=play})

if(options.has('soundscape-test'))void import('./soundscape-game-suite')

if(options.has('safari-audio-game')){
  const diagnostics=document.createElement('aside')
  diagnostics.style.cssText='position:fixed;left:8px;top:8px;z-index:90;max-width:90vw;background:#102036;color:#fff;padding:8px;font:13px monospace'
  diagnostics.innerHTML='<button id="safari-game-sample">Проверить звук в игре</button><p id="safari-game-result">Дождитесь острова, затем нажмите кнопку.</p>'
  document.body.append(diagnostics)
  const button=diagnostics.querySelector<HTMLButtonElement>('button')!
  const result=diagnostics.querySelector('p')!
  const engine=Howler as typeof Howler & {state?:string;_audioUnlocked?:boolean;_howls:Array<Howl & {_src:string;_webAudio:boolean;_playLock:boolean}>}
  button.onclick=()=>{
    button.disabled=true;result.textContent='Измеряем…'
    setTimeout(()=>{
      const groups=engine._howls
      const playing=groups.filter(h=>h.playing()).map(h=>String(h._src).split('/').at(-1))
      result.textContent=JSON.stringify({scene:document.querySelector<HTMLElement>('.island-exploration')?.dataset.sceneStatus,sound:document.querySelector('.sound-toggle')?.getAttribute('aria-pressed'),visibility:document.visibilityState,context:Howler.ctx?.state,engine:engine.state,unlocked:engine._audioUnlocked,codec:Howler.codecs('wav'),groups:groups.length,loaded:groups.filter(h=>h.state()==='loaded').length,playing,notLoaded:groups.filter(h=>h.state()!=='loaded').map(h=>String(h._src).split('/').at(-1))})
      button.disabled=false
    },2500)
  }
  if(import.meta.hot)import.meta.hot.dispose(()=>diagnostics.remove())
}

if(options.has('release-final-check'))void import('./release-final-check')
