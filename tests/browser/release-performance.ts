import './download-report'
import { secretIds } from '../../src/shared/config/secrets/index.ts'
import type { WebGLRenderer } from 'three'
const out=document.querySelector('#results')!,key='happy-new-year:release-test'
const frame=document.createElement('iframe');document.body.append(frame)
const wait=(ms=100)=>new Promise<void>(r=>setTimeout(r,ms)),assert=(v:unknown,m:string)=>{if(!v)throw Error(m)}
let child:Window & {artFixture:any}
const f=()=>child.artFixture,s=()=>f().state()
const q=(sel:string)=>child.document.querySelector<HTMLElement>(sel)
const mode=()=>q('.island-exploration')?.dataset.finaleMode
const seed=(found:readonly string[],done=false,soundEnabled=false)=>localStorage.setItem(key,JSON.stringify({version:2,foundSecrets:found,soundEnabled,finaleCompleted:done}))
const until=async(fn:()=>boolean,ms=20000)=>{const start=performance.now();while(!fn()){if(performance.now()-start>ms)throw Error('Таймаут');await wait(40)}}
async function load(params='',ready=true){
 await new Promise<void>(r=>{frame.onload=()=>r();frame.src='./art-live.html?release-test&'+params+'&t='+Date.now()})
 child=frame.contentWindow as typeof child
 if(ready)await until(()=>{try{return !!s().controls&&s().gl.info.render.frame>0}catch{return false}})
 await wait(150)
}
function button(name:string){return [...child.document.querySelectorAll('button')].find(x=>x.textContent===name)}
async function click(name:string){const b=button(name);assert(b,'Нет кнопки '+name);b!.focus();b!.click();await wait(150)}
const percentile=(v:number[],p:number)=>v.length?Math.round(v.slice().sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(v.length*p))]*100)/100:null
function resources(){return (child.performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(r=>/\/audio\/[^/]+\.wav$/.test(r.name)).map(r=>({name:r.name.split('/').at(-1),start:Math.round(r.startTime),end:Math.round(r.responseEnd),bytes:r.encodedBodySize,transfer:r.transferSize}))}
async function sample(label:string,rotate=false,ms=2600){
 const gl=s().gl as WebGLRenderer,old=gl.render,times:number[]=[],cpu:number[]=[],calls:number[]=[],tris:number[]=[]
 const area=q('.scene')!,before=s().camera.position.clone();if(rotate)area.focus()
 const started=performance.now()
 gl.render=function(scene,camera){const begin=performance.now();old.call(this,scene,camera);times.push(begin);cpu.push(performance.now()-begin);calls.push(this.info.render.calls);tris.push(this.info.render.triangles)}
 if(rotate)area.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}))
 try{await wait(ms)}finally{if(rotate)child.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}));gl.render=old}
 assert(!document.hidden&&!child.document.hidden,'Вкладка скрыта')
 if(rotate)assert(before.distanceTo(s().camera.position)>.02,'Камера не двигалась в активном замере')
 const intervals=times.slice(1).map((t,i)=>t-times[i])
 return {label,dpr:s().viewport.dpr,ms:Math.round(performance.now()-started),frames:times.length,fps:Math.round(times.length*1000/(performance.now()-started)*10)/10,p50:percentile(intervals,.5),p95:percentile(intervals,.95),cpu50:percentile(cpu,.5),cpu95:percentile(cpu,.95),calls:percentile(calls,.5),triangles:percentile(tris,.5),...gl.info.memory}
}
const report:unknown[]=[]
const show=()=>{out.textContent=JSON.stringify(report,null,2)}
async function run(){
 report.length=0;seed([]);await load();await wait(700)
 const gl=s().gl as WebGLRenderer,ctx=gl.getContext(),ext=ctx.getExtension('WEBGL_debug_renderer_info')
 report.push({browser:child.navigator.userAgent,gpu:ctx.getParameter(ext?.UNMASKED_RENDERER_WEBGL??ctx.RENDERER),canvas:[s().size.width,s().size.height],dpr:s().viewport.dpr,firstFrameMs:Math.round(f().firstFrameMs()),audioBeforeGesture:resources()});show()
 report.push(await sample('активный начальный обзор',true));show()
 seed(secretIds,true);await load();await wait(500)
 report.push(await sample('активный праздничный обзор',true));show()
 await click('Повторить финал')
 report.push(await sample('финал, полный интервал',false,12000));show()
 await until(()=>mode()==='festive');report.push({result:'PASS',progress:q('.progress p')?.textContent});show()
}
document.querySelector<HTMLButtonElement>('#run')!.onclick=()=>void run().catch(e=>{report.push({error:String(e)});show()})
const status=()=>q('.island-exploration')?.dataset.sceneStatus
const progress=()=>q('.progress p')?.textContent
const record=()=>JSON.parse(localStorage.getItem(key)!)
async function ready(){await until(()=>status()==='ready'&&!!s().controls&&s().gl.info.render.frame>0)}
async function tap(id:string){
 const canvas=s().controls.domElement as HTMLCanvasElement,release=canvas.releasePointerCapture.bind(canvas)
 canvas.releasePointerCapture=n=>{if(canvas.hasPointerCapture(n))release(n)}
 for(const polar of [1.1,1.3,.8])for(let i=0;i<24;i++){
   f().pose(i*Math.PI/12,polar,1)
   if(f().point(id)){f().tap(id);await wait(100);return}
 }
 throw Error('Нет детали '+id)
}
async function recover(){
 await click('Повторить загрузку сцены');await ready();await wait(200)
}
async function lose(){
 const old=s().gl as WebGLRenderer,oldCanvas=old.domElement
 const ext=old.getContext().getExtension('WEBGL_lose_context');assert(ext,'Расширение WEBGL_lose_context недоступно')
 ext!.loseContext();await until(()=>status()==='context-lost')
 assert(!q('canvas')&&button('Повторить загрузку сцены'),'Нет замены canvas')
 assert(f().audioInfo().playing===0,'Звук при потере контекста')
 const frames=old.info.render.frame;await wait(650)
 assert(old.info.render.frame===frames,'Продолжились кадры старого renderer')
 await recover()
 assert(s().gl.domElement!==oldCanvas&&!s().gl.getContext().isContextLost(),'Нет нового рабочего контекста')
 return {oldFramesAfterLoss:old.info.render.frame-frames,oldMemory:{...old.info.memory}}
}
async function step(name:string,fn:()=>Promise<unknown>){try{report.push({pass:name,data:await fn()})}catch(e){report.push({fail:name,error:String(e)})}show()}
async function robust(){
 report.length=0;show()
 await step('Отказ создания WebGL: титры и прогресс, повторная попытка',async()=>{
   seed(['lamp-switch']);const before=localStorage.getItem(key)
   await load('no-webgl',false);await until(()=>status()==='unsupported'||status()==='render')
   assert(progress()==='1 из 7'&&localStorage.getItem(key)===before,'Сохранение изменилось')
   await click('Титры и источники');assert(!q('#resource-credits-panel')?.hasAttribute('hidden'),'Титры недоступны')
   await click('Закрыть титры')
   f().allowContext();await recover()
   assert(progress()==='1 из 7'&&localStorage.getItem(key)===before,'Потеря сохранения')
   return {status:status(),progress:progress()}
 })
 await step('Ошибка gl.render: выдаётся экран восстановления',async()=>{
   const before=localStorage.getItem(key),gl=s().gl as WebGLRenderer
   gl.render=()=>{throw Error('test renderer failure')}
   s().invalidate();await until(()=>status()==='render');assert(!q('canvas'),'Canvas остался')
   await recover();assert(localStorage.getItem(key)===before,'Ошибка изменила запись')
   return {status:status()}
 })
 await step('Реальная потеря контекста в поиске при звуке',async()=>{
   seed(['lamp-switch'],false,true);await load();await ready()
   // Требуется доверенный жест: на стенде вручную нажать Tab/клик в iframe.
   report.push({instruction:'Кликните по сцене внутри iframe для разрешения звука (ожидание до 20 секунд).'});show()
   await until(()=>f().audioInfo().groups===11)
   await until(()=>f().audioInfo().playing>=2,20000)
   const before=localStorage.getItem(key),firstFrameMs=Math.round(f().firstFrameMs()),metrics=await lose()
   assert(progress()==='1 из 7'&&localStorage.getItem(key)===before,'Потеря прогресса')
   return {...metrics,firstFrameMs,audioAfterRetry:f().audioInfo(),audioRequests:resources()}
 })
 await step('Потеря контекста после седьмой находки: восстановлен festive',async()=>{
   seed(secretIds.slice(0,-1));await load();await ready();await tap(secretIds.at(-1)!)
   await until(()=>mode()==='playing');assert(progress()==='7 из 7','Не начат финал')
   const data=await lose()
   await until(()=>mode()==='festive'&&record().finaleCompleted)
   assert(progress()==='7 из 7'&&q('.finale-greeting')&&s().controls.enabled,'Нет праздничного результата')
   return {...data,progress:progress(),mode:mode()}
 })
 await step('Все семь деталей доступны в исходном и праздничном мире; несколько циклов и unmount',async()=>{
   seed([]);await load();await ready()
   const cycle=async()=>{
     for(const id of secretIds)await tap(id)
     await until(()=>mode()==='playing');await click('Пропустить');await until(()=>mode()==='festive')
     await wait(250)
     const v=f().inspect()
     assert(v.ids.length===7&&secretIds.every(id=>v.awake.levels[id]===1)&&['dim','wave','decorations','star','islands','camera'].every(k=>v.visual[k]===1),'Финал не совпал')
     for(const id of secretIds)await tap(id)
     assert(progress()==='7 из 7'&&f().inspect().signs['entrance-arch-sign']&&f().inspect().signs['keeper-sign'],'Праздничные детали/вывески')
     await click('Повторить финал');await click('Пропустить');await until(()=>mode()==='festive')
     await click('Начать заново');await click('Сбросить прогресс');await until(()=>progress()==='0 из 7');await wait(450)
     return {...s().gl.info.memory}
   }
   const cycles=[await cycle(),await cycle(),await cycle()]
   assert(cycles.every(x=>x.geometries===cycles[0].geometries&&x.textures===cycles[0].textures),'Рост ресурсов '+JSON.stringify(cycles))
   f().motion(true);await wait(250);const idle=await sample('reduced idle',false,750)
   const old=f().unmount(),frames=old.info.render.frame;await wait(900)
   assert(old.info.render.frame===frames&&old.info.memory.geometries===0&&old.info.memory.textures===0&&f().audioInfo().groups===0,'Утечка после unmount')
   return {cycles,idle,unmount:{...old.info.memory,frames:old.info.render.frame-frames}}
 })
 report.push({result:'DONE'});show()
}
document.querySelector<HTMLButtonElement>('#robust')!.onclick=()=>void robust().catch(e=>{report.push({error:String(e)});show()})
