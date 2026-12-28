import './download-report'
import type { WebGLRenderer } from 'three'
const out=document.querySelector('#results')!,keys=['happy-new-year:art-test']
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms)),assert=(v:unknown,m:string)=>{if(!v)throw Error(m)}
let frame:HTMLIFrameElement,child:any
const state=()=>child.artFixture?child.artFixture.state():child.fixtureState()
const mode=()=>child.document.querySelector('.island-exploration')?.getAttribute('data-finale-mode')
async function until(fn:()=>boolean,ms=20000){const t=performance.now();while(!fn()){if(performance.now()-t>ms)throw Error('Таймаут');await wait(40)}}
const click=async(text:string)=>{const b=[...child.document.querySelectorAll('button')].find((o:any)=>o.textContent===text) as HTMLButtonElement;assert(b,text);b.click();await wait(180)}
const ids=['lamp-switch','woodpile','bakery-bell','weathercock','tree-plug','mitten','frozen-bell']
const skip=()=>click('Пропустить'),reset=async()=>{await click('Начать заново');await click('Сбросить прогресс')}
// Reset may replace OrbitControls’ event target; synthetic pointers never acquire native capture.
const guarded=new WeakSet<HTMLElement>()
function guardSyntheticCapture(){const canvas=state().controls.domElement as HTMLElement;if(guarded.has(canvas))return;guarded.add(canvas);const release=canvas.releasePointerCapture.bind(canvas);canvas.releasePointerCapture=(id:number)=>{if(canvas.hasPointerCapture(id))release(id)}}
const start=async()=>{guardSyntheticCapture();const f=child.artFixture;for(const id of ids){let found=false;for(const polar of [1.1,1.3,.8]){for(let i=0;i<24;i++){f.pose(i*Math.PI/12,polar,1);if(f.point(id)){f.tap(id);found=true;break}}if(found)break}assert(found,'Нет детали '+id);await wait(100)}await until(()=>mode()==='playing')}

const memory=()=>({...state().gl.info.memory})
const percentile=(a:number[],p:number)=>{a.sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:null}
async function sample(label:string){
 assert(!document.hidden&&!child.document.hidden,'Измерение требует видимой вкладки')
 const s=state(),gl=s.gl as WebGLRenderer,raf:number[]=[],cpu:number[]=[],renderAt:number[]=[],frameStart=gl.info.render.frame,render=gl.render
 let running=true,last:number|null=null
 gl.render=function(scene,camera){const begin=performance.now();render.call(this,scene,camera);cpu.push(performance.now()-begin);renderAt.push(begin)}
 const tick=(now:number)=>{if(!running)return;if(last!==null)raf.push(now-last);last=now;child.requestAnimationFrame(tick)}
 child.requestAnimationFrame(tick)
 try{await wait(1200)}finally{running=false;gl.render=render}
 assert(!document.hidden&&!child.document.hidden,'Вкладка скрылась при измерении')
 const intervals=renderAt.slice(1).map((t,i)=>t-renderAt[i])
 return {label,canvas:[s.size.width,s.size.height],dpr:s.viewport.dpr,renderedFrames:gl.info.render.frame-frameStart,rafSamples:raf.length,rafMedian:percentile(raf,.5),rafP95:percentile(raf,.95),renderIntervalMedian:percentile(intervals,.5),renderIntervalP95:percentile(intervals,.95),renderCpuMedian:percentile(cpu,.5),renderCpuP95:percentile(cpu,.95),calls:gl.info.render.calls,triangles:gl.info.render.triangles,...memory()}
}
async function run(){
 const saved=keys.map(k=>localStorage.getItem(k)),metrics:any[]=[],steps:string[]=[],errors:string[]=[]
 const show=()=>out.textContent=steps.join('\n')
 frame=document.createElement('iframe');document.body.append(frame)
 try{
 for(const legacy of [false]){
  const name='06';for(const key of keys)localStorage.setItem(key,JSON.stringify({version:1,foundSecrets:[],soundEnabled:false}))
  await new Promise<void>(r=>{frame.onload=()=>r();frame.src=legacy?'./fixture.html?perf=1':'./art-live.html?test&silent'})
  child=frame.contentWindow;child.addEventListener('error',(e:any)=>errors.push(e.message));child.addEventListener('unhandledrejection',(e:any)=>errors.push(String(e.reason)))
  await until(()=>{try{return !!state()?.controls&&state().gl.info.render.frame>0}catch{return false}});guardSyntheticCapture();await wait(500)
  const gl=state().gl,ctx=gl.getContext(),extension=ctx.getExtension('WEBGL_debug_renderer_info')
  metrics.push({scene:name,browser:child.navigator.userAgent,viewport:[child.innerWidth,child.innerHeight],gpu:extension?ctx.getParameter(extension.UNMASKED_RENDERER_WEBGL):ctx.getParameter(ctx.RENDERER),shadows:gl.shadowMap.enabled})
  metrics.push({scene:name,...await sample('исследование')});await start();await until(()=>{const root=state().scene.getObjectByName(legacy?'town-celebration':'art-celebration');return root?.userData.star===1&&root?.userData.islands>0});metrics.push({scene:name,...await sample('кульминация')});await until(()=>mode()==='festive');metrics.push({scene:name,...await sample('праздничное исследование')});await reset();await wait(400)
  // Первый полный показ прогревает все варианты материалов и геометрии.
  const before=memory(),cycles=[]
  for(let i=0;i<6;i++){await start();await skip();await reset();await wait(250);cycles.push(memory())}
  const after=memory();metrics.push({scene:name,label:'ресурсы после прогрева и 6 циклов',before,cycles,after})
  assert(before.geometries===after.geometries&&before.textures===after.textures,name+': ресурсы растут после прогрева')
  metrics.push({scene:name,...await sample('возврат после циклов')})
  if(!legacy){
   child.artFixture.motion(true);await wait(250);metrics.push({scene:name,...await sample('reduced-motion: статичная сцена')})
   const renderer=child.artFixture.unmount(),counter=renderer.info.render.frame;await wait(900)
   metrics.push({scene:name,label:'размонтирование',memory:{...renderer.info.memory},framesAfterUnmount:renderer.info.render.frame-counter})
   assert(renderer.info.memory.geometries===0&&renderer.info.memory.textures===0,'Ресурсы не освобождены при размонтировании')
   child.artFixture.remount();await until(()=>{try{return !!state()?.controls&&state().gl.info.render.frame>0}catch{return false}})
   child.artFixture.motion(false);guardSyntheticCapture();await start();await skip();await reset();steps.push('PASS повторное монтирование StrictMode и игровое прохождение')
  }
  steps.push('PASS '+name+': измерения, 6 циклов и стабильные ресурсы');show()
 }
 assert(errors.length===0,errors.join('; '));steps.push('PASS ошибки JavaScript отсутствуют')
 }catch(e){steps.push('FAIL '+String(e))}finally{frame.remove();keys.forEach((k,i)=>{if(saved[i]===null)localStorage.removeItem(k);else localStorage.setItem(k,saved[i]!)})}
 out.textContent=navigator.userAgent+'\n'+steps.join('\n')+'\nОшибки: '+JSON.stringify(errors)+'\nМетрики:\n'+JSON.stringify(metrics,null,2)
}
document.querySelector<HTMLButtonElement>('#run')!.onclick=async function(){const b=this as HTMLButtonElement;b.disabled=true;try{await run()}finally{b.disabled=false}}
