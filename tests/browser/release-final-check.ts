import { Howl, Howler } from 'howler'
import type { WebGLRenderer } from 'three'
import { secretIds, type SecretId } from '../../src/shared/config/secrets/index.ts'

const f=()=> (window as any).artFixture,s=()=>f().state()
const q=(sel:string)=>document.querySelector<HTMLElement>(sel)
const status=()=>q('.island-exploration')?.dataset.sceneStatus
const mode=()=>q('.island-exploration')?.dataset.finaleMode
const progress=()=>q('.progress p')?.textContent
const wait=(ms=100)=>new Promise<void>(r=>setTimeout(r,ms))
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m)}
async function until(fn:()=>boolean,ms=20000){const t=performance.now();while(!fn()){if(performance.now()-t>ms)throw Error('Таймаут');assert(!document.hidden,'Вкладка скрыта');await wait(50)}}
const panel=document.createElement('aside')
panel.style.cssText='position:fixed;left:8px;top:8px;z-index:90;max-width:min(750px,90vw);max-height:42vh;overflow:auto;background:#102036;color:#fff;padding:8px;font:13px monospace'
panel.innerHTML='<button id="release-final-run">Выпускная проверка (~50 с)</button> <button id="release-final-copy" disabled>Скопировать результат</button><p id="release-final-status">Дождитесь острова. Нажмите один раз, не переключайте вкладку до DONE.</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere" id="release-final-result"></pre>'
document.body.append(panel)
const run=panel.querySelector<HTMLButtonElement>('#release-final-run')!,copy=panel.querySelector<HTMLButtonElement>('#release-final-copy')!,summary=panel.querySelector<HTMLElement>('#release-final-status')!,out=panel.querySelector<HTMLElement>('pre')!
const report:Record<string,unknown>={},errors:string[]=[],audioEvents:string[]=[]
const engine=Howler as typeof Howler & {_howls:Array<Howl & {_src:string}>}
const audioName=(h:typeof engine._howls[number])=>String(h._src).split('/').at(-1)!
const playing=()=>engine._howls.filter(h=>h.playing()).map(audioName)
const show=()=>{out.textContent=JSON.stringify(report);copy.disabled=false}
copy.onclick=()=>void navigator.clipboard.writeText(out.textContent??'').then(()=>{copy.textContent='Скопировано'},()=>{const r=document.createRange();r.selectNodeContents(out);getSelection()?.removeAllRanges();getSelection()?.addRange(r)})
async function step(name:string,fn:()=>Promise<unknown>){summary.textContent=name;try{report[name]={pass:true,data:await fn()}}catch(e){report[name]={pass:false,error:String(e)}}show()}
const click=async(name:string)=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent===name);assert(b,'Нет кнопки '+name);b!.click();await wait(150)}
const percentile=(v:number[],p:number)=>v.length?Math.round(v.slice().sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(v.length*p))]*10)/10:null
async function sample(rotate:boolean,minMs:number,end?:()=>boolean){
 const gl=s().gl as WebGLRenderer,old=gl.render,times:number[]=[],cpu:number[]=[],calls:number[]=[],tris:number[]=[]
 const area=q('.scene')!;let last=s().controls.getAzimuthalAngle(),degrees=0
 if(rotate)area.focus()
 const started=performance.now()
 gl.render=function(scene,camera){const begin=performance.now();old.call(this,scene,camera);times.push(begin);cpu.push(performance.now()-begin);calls.push(this.info.render.calls);tris.push(this.info.render.triangles);if(rotate){const next=s().controls.getAzimuthalAngle(),delta=Math.atan2(Math.sin(next-last),Math.cos(next-last));degrees+=Math.abs(delta)*180/Math.PI;last=next}}
 if(rotate)area.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}))
 try{while(performance.now()-started<minMs||(end&&!end())){assert(!document.hidden,'Вкладка скрыта');if(performance.now()-started>25000)throw Error('Таймаут замера');await wait(80)}}finally{if(rotate)window.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}));gl.render=old}
 const elapsed=performance.now()-started,intervals=times.slice(1).map((t,i)=>t-times[i])
 assert(times.length>0,'Нет отрисованных кадров')
 if(rotate)assert(degrees>30,'Камера не вращалась')
 return {ms:Math.round(elapsed),frames:times.length,fps:Math.round(times.length*1000/elapsed*10)/10,p95:percentile(intervals,.95),cpu95:percentile(cpu,.95),calls:percentile(calls,.5),triangles:percentile(tris,.5),degrees:Math.round(degrees),dpr:s().viewport.dpr}
}
const allowSyntheticPointer=()=>{const canvas=s().controls.domElement as HTMLCanvasElement,release=canvas.releasePointerCapture.bind(canvas);canvas.releasePointerCapture=n=>{if(canvas.hasPointerCapture(n))release(n)}}
async function tap(id:SecretId){
 for(const polar of [1.1,1.3,.8])for(let i=0;i<24;i++){f().pose(i*Math.PI/12,polar,1);if(f().point(id)){f().tap(id);await wait(100);return}}
 throw Error('Нет видимой детали '+id)
}
async function credits(){await click('Титры и источники');assert(!q('#resource-credits-panel')?.hasAttribute('hidden')&&q('#resource-credits-panel')!.querySelectorAll('a').length===7,'Титры недоступны');await click('Закрыть титры')}
function framePixels(){const gl=s().gl as WebGLRenderer,ctx=gl.getContext();gl.render(s().scene,s().camera);const w=ctx.drawingBufferWidth,h=ctx.drawingBufferHeight,pixels=new Uint8Array(w*h*4);ctx.readPixels(0,0,w,h,ctx.RGBA,ctx.UNSIGNED_BYTE,pixels);let colored=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]&&(pixels[i]||pixels[i+1]||pixels[i+2]))colored++;assert(colored>100&&ctx.getError()===0,'Нет цветных пикселей');return {width:w,height:h,colored}}
window.addEventListener('error',e=>errors.push(e.message));window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
run.onclick=async()=>{
 run.disabled=true
 try{
  await until(()=>status()==='ready'&&!!s().controls)
  assert(progress()==='0 из 7','Для начала откройте стенд с reset')
  f().motion(false);allowSyntheticPointer()
  const ctx=(s().gl as WebGLRenderer).getContext(),ext=ctx.getExtension('WEBGL_debug_renderer_info')
  report.device={browser:navigator.userAgent,gpu:ctx.getParameter(ext?.UNMASKED_RENDERER_WEBGL??ctx.RENDERER),viewport:[innerWidth,innerHeight],canvas:[s().size.width,s().size.height],dpr:s().viewport.dpr};show()
  await step('Звук и видимый кадр',async()=>{await until(()=>engine._howls.length===11&&engine._howls.every(h=>h.state()==='loaded')&&playing().includes('snowfall-background.wav')&&playing().includes('winter-wind.wav'),10000);engine._howls.forEach(h=>h.on('play',()=>audioEvents.push(audioName(h))));return {pixels:framePixels(),loaded:11,playing:playing()}})
  await step('Начальный активный обзор',async()=>sample(true,6500))
  await step('Resize canvas и полный обзор',async()=>{const scene=q('.scene')!,original=scene.getAttribute('style'),before=s().size.width;try{scene.style.width=Math.max(270,Math.round(before*.7))+'px';scene.style.height='520px';scene.style.minHeight='0';await until(()=>Math.abs(s().size.width-before)>20);const resized=framePixels();const views=[];for(let i=0;i<8;i++){f().pose(i*Math.PI/4);const frame=framePixels();views.push(frame.colored)}return {initialWidth:before,resized,views}}finally{if(original===null)scene.removeAttribute('style');else scene.setAttribute('style',original);await wait(300)}})
  await step('Титры и подсказка',async()=>{await credits();await until(()=>!!q('.hint-button'),33000);assert(!q('#hint-message')?.textContent&&progress()==='0 из 7','Подсказка открылась сама');await click('Подсказка');assert(q('#hint-message')?.textContent&&progress()==='0 из 7','Нет подсказки');return {hint:true}})
  await step('Семь находок и автоматическое превращение',async()=>{for(const [i,id] of secretIds.entries()){await tap(id);await until(()=>progress()===(i+1)+' из 7',2500)}assert(mode()==='playing','Не запущен финал');return {progress:progress(),mode:mode()}})
  await step('Полный финал и FPS',async()=>{const stats=await sample(false,12000,()=>mode()==='festive');assert(!!q('.finale-greeting')&&progress()==='7 из 7','Нет поздравления');return {...stats,mode:mode(),audioEvents:[...audioEvents]}})
  await step('Праздничный активный обзор',async()=>sample(true,6500))
  await step('Звук, титры, повтор и пропуск',async()=>{assert(secretIds.every(id=>audioEvents.includes(id+'.wav')),'Не все Foley запустились: '+audioEvents.join(','));assert(audioEvents.includes('snowfall-finale.wav')&&audioEvents.includes('finale-chimes.wav'),'Нет музыки/перезвона финала');await credits();await click('Повторить финал');await until(()=>mode()==='playing');await click('Пропустить');await until(()=>mode()==='festive');await click('Звук: включён');assert(playing().length===0,'Mute не остановил звук');await click('Звук: выключен');await until(()=>playing().includes('snowfall-background.wav')&&playing().includes('winter-wind.wav'));return {playing:playing()}})
  await step('Сохранение, восстановление, сброс',async()=>{assert(JSON.parse(localStorage.getItem('happy-new-year:greeting')!).finaleCompleted,'Нет finaleCompleted');f().unmount();f().remount();await until(()=>status()==='ready'&&mode()==='festive'&&progress()==='7 из 7');assert(playing().length===0,'Автозвук после перемонтирования');const confirm=window.confirm;window.confirm=()=>true;try{await click('Начать заново');await until(()=>progress()==='0 из 7'&&mode()==='exploring');const saved=JSON.parse(localStorage.getItem('happy-new-year:greeting')!);assert(saved.foundSecrets.length===0&&saved.soundEnabled===true,'Неверный сброс')}finally{window.confirm=confirm}return {progress:progress()}})
 }catch(e){report.fatal=String(e)}finally{report.errors=errors;report.done=true;show();summary.textContent='DONE — скопируйте результат. Для повторной проверки перезагрузите страницу.'}
}
