import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { _roots } from '@react-three/fiber'
import { Vector2 } from 'three'
import { pickDetail } from '../../src/features/explore-island/model/picking'
import { GreetingPage } from '../../src/pages/greeting'
import { WinterTown } from '../../src/entities/winter-town'
// Историческая геометрия 04 для сохранённых baseline-сценариев. Художественные проверки — art-live / art-finale.
const legacyScene={town:WinterTown,framing:{width:15,height:12,target:[0,.65,0] as [number,number,number]},finaleView:null}
function App(){return <GreetingPage scene={legacyScene}/>}
import '../../src/app/styles/index.css'
const root=createRoot(document.getElementById('root')!)
const options = new URLSearchParams(location.search)
if(options.has('perf')){
 const native=window.localStorage,key='happy-new-year:baseline-test'
 Object.defineProperty(window,'localStorage',{configurable:true,get:()=>({getItem:()=>native.getItem(key),setItem:(_key:string,value:string)=>native.setItem(key,value),removeItem:()=>native.removeItem(key)})})
}
if (options.has('denied')) Object.defineProperty(window, 'localStorage', { get() { throw new Error('test: denied') } })
if (options.has('motion')) {
  const original = window.matchMedia.bind(window)
  const query = new EventTarget() as MediaQueryList
  let reduced = false
  Object.defineProperties(query, { matches: { get: () => reduced }, media: { value: '(prefers-reduced-motion: reduce)' } })
  window.matchMedia = value => value.includes('prefers-reduced-motion') ? query : original(value)
  Object.assign(window, { fixtureMotion: (value: boolean) => { reduced = value; query.dispatchEvent(new Event('change')) } })
}
if (options.has('reduced')) {
  const original = window.matchMedia.bind(window)
  window.matchMedia = query => query.includes('prefers-reduced-motion') ? Object.defineProperty(original(query), 'matches', { value: true }) : original(query)
}
if(options.has('manual')) {
  const previous=localStorage.getItem('happy-new-year:greeting')
  localStorage.removeItem('happy-new-year:greeting')
  window.addEventListener('beforeunload',()=>{ if(previous===null) localStorage.removeItem('happy-new-year:greeting'); else localStorage.setItem('happy-new-year:greeting',previous) })
  const button=document.createElement('button')
  button.textContent='Новая тестовая сессия'
  button.style.cssText='position:fixed;left:8px;bottom:8px;z-index:20;padding:12px'
  button.onclick=()=>{localStorage.removeItem('happy-new-year:greeting');root.render(<StrictMode><App key={Date.now()} /></StrictMode>)}
  document.body.append(button)
}
if(options.has('missing-audio')) {
  const original=XMLHttpRequest.prototype.open
  XMLHttpRequest.prototype.open=function(method: string,url: string | URL,async: boolean=true,user: string | null=null,password: string | null=null) {
    original.call(this,method,String(url).includes('lamp-switch.wav') ? String(url).replace('lamp-switch.wav','missing.wav') : url,async,user,password)
  }
}
root.render(<StrictMode><App /></StrictMode>)
// Диагностика только тестовой страницы; production-код не экспортирует состояние.
Object.assign(window, { fixturePick: (x: number,y: number) => { const canvas=document.querySelector('canvas')!; const state=_roots.get(canvas)!.store.getState(); return pickDetail(state.raycaster,new Vector2(x,y),state.camera,state.scene) }, fixtureState: () => {
  const canvas = document.querySelector('canvas')
  return canvas ? _roots.get(canvas)?.store.getState() : undefined
} })
