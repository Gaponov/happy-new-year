import './download-report'
import { Box3 } from 'three'
import type { SecretId } from '../../src/entities/winter-town'
type Fixture=Window & {artFixture:any}
const result=document.querySelector('#results')!,key='happy-new-year:art-test'
const wait=(ms=100)=>new Promise<void>(r=>setTimeout(r,ms))
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m)}
let frame:HTMLIFrameElement,child:Fixture
const f=()=>child.artFixture,s=()=>f().state(),inspect=()=>f().inspect()
const report:string[]=[],visibility:unknown[]=[],errors:string[]=[]
const show=()=>result.textContent=report.join('\n')
async function until(fn:()=>boolean,ms=20000){const t=performance.now();while(!fn()){if(performance.now()-t>ms)throw Error('Таймаут');await wait(50)}}
async function load(q=''){
 await new Promise<void>(r=>{frame.onload=()=>r();frame.src='./art-live.html?test&'+q+'&t='+Date.now()})
 child=frame.contentWindow as Fixture
 child.addEventListener('error',e=>errors.push(e.message));child.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
 await until(()=>{try{return !!child.artFixture&&!!s().controls&&s().gl.info.render.frame>0}catch{return false}})
 const canvas=s().controls.domElement,release=canvas.releasePointerCapture.bind(canvas)
 canvas.releasePointerCapture=(id:number)=>{if(canvas.hasPointerCapture(id))release(id)}
 await wait(150)
}
const click=async(text:string)=>{const b=[...child.document.querySelectorAll('button')].find(x=>x.textContent===text);assert(b,'Нет кнопки '+text);b!.click();await wait(150)}
async function accessible(label:string,activate=false){
 for(const binding of f().bindings){
  let found:unknown=null,blocked=false
  for(const polar of [1.1,1.3,.8]){
   for(let i=0;i<24;i++){
    const angle=i*Math.PI/12;f().pose(angle,polar,1);const p=f().point(binding.id)
    if(p&&!found)found={angle,polar,...p}
    if(!p)blocked=true
   }
   if(found)break
  }
  assert(found,`Недоступна ${binding.id} (${label})`)
  visibility.push({state:label,id:binding.id,view:found,hasOccludedView:blocked})
  const view=found as {angle:number;polar:number};f().pose(view.angle,view.polar,1)
  const before=inspect().progress;f().tap(binding.id,true);await wait();assert(inspect().progress===before,'Перетаскивание активировало '+binding.id)
  if(activate){
   f().pose(view.angle,view.polar,1);f().tap(binding.id);await wait()
   const glow=s().scene.getObjectByName('selection-feedback')
   assert(inspect().mode==='playing'||glow,`Нет отклика ${binding.id}`)
   if(glow)assert(glow.geometry.type==='PlaneGeometry'&&glow.material.isShaderMaterial&&glow.material.transparent&&!glow.material.depthWrite&&glow.material.depthTest&&glow.userData.pickThrough,`Свечение ${binding.id} должно быть мягким и не перекрывать picking`)
  }
 }
}
async function run(){
 const saved=localStorage.getItem(key);report.length=0;visibility.length=0;errors.length=0
 frame=document.createElement('iframe');document.body.append(frame)
 const step=async(name:string,fn:()=>Promise<void>)=>{try{await fn();report.push('PASS '+name)}catch(e){report.push('FAIL '+name+': '+e)}show()}
 try{
 await step('Исходные фонари и надписи; ровно семь деталей',async()=>{await load('reset');const v=inspect();assert(v.lamps.length===4&&v.lamps.every((n:number)=>n===0),'Фонари включены');assert(new Set(v.ids).size===7&&v.ids.length===7,'Неверные секреты');assert(v.signs['entrance-arch-sign'].text==='ДИТ "Сервисы" и безопасности'&&v.signs['keeper-sign'].text==='Frontend Universe','Текст');assert(v.tap,'Нет стартового выключателя')})
 await step('Первый секрет: drag, одно пробуждение, повтор, reload',async()=>{f().tap('lamp-switch',true);await wait();assert(inspect().progress==='0 из 7','Drag активировал');f().pose();f().tap('lamp-switch');await wait(1900);assert(inspect().lamps.every((n:number)=>n===2)&&inspect().signs['keeper-sign'].emission===0,'Фонари не включились или вывеска зажглась раньше флюгера');assert(inspect().signs['entrance-arch-sign'].emission===1.35,'Арка не загорелась от выключателя');f().tap('lamp-switch');await wait();assert(inspect().progress==='1 из 7','Повтор изменил прогресс');await load();assert(inspect().plays===0&&inspect().awake.reactionComplete&&inspect().lamps.every((n:number)=>n===2)&&inspect().signs['keeper-sign'].emission===0&&inspect().signs['entrance-arch-sign'].emission===1.35,'Повтор при reload')})
 await step('Опоры арки не пересекают лицевую поверхность вывески',async()=>{
  const scene=s().scene;scene.updateMatrixWorld(true)
  const sign=scene.getObjectByName('entrance-arch-sign')
  assert(sign,'Нет вывески арки')
  const bounds=new Box3().setFromObject(sign)
  for(const id of ['arch-support--1','arch-support-1']){
   const support=scene.getObjectByName(id);assert(support,'Нет опоры арки')
   support.traverse((o:any)=>{if(o.isMesh)assert(!new Box3().setFromObject(o).intersectsBox(bounds),'Опора закрывает надпись')})
  }
 })
 await step('Колокольчик пекарни свободно висит рядом с козырьком',async()=>{
  const scene=s().scene;scene.updateMatrixWorld(true)
  const bell=scene.getObjectByName('art-bakery-bell'),canopy=scene.getObjectByName('bakery-door-canopy')
  assert(bell&&canopy,'Нет колокольчика или козырька')
  assert(!new Box3().setFromObject(bell).intersectsBox(new Box3().setFromObject(canopy)),'Колокольчик пересекает козырёк двери')
 })
 await step('Семь деталей и перетаскивание: спящий город',async()=>{await accessible('sleeping')})
 await step('Дома и мост перекрывают тайники',async()=>{f().pose(.64,1.1,1);assert(!f().point('woodpile'),'Дом не перекрыл поленницу');let blocked=false;for(let i=0;i<24;i++){f().pose(i*Math.PI/12,1.1,1);blocked ||= !f().point('frozen-bell')}assert(blocked,'Мост не перекрывает лёд')})
 await step('Снег: видимость, reduced motion и пауза финала',async()=>{const t=inspect().snow.elapsed;await wait(250);assert(inspect().snow.elapsed>t,'Снег не движется');f().hidden(true);const h=inspect().snow.elapsed;await wait(350);assert(inspect().snow.elapsed===h,'Скрытый снег движется');f().hidden(false);await wait(120);assert(inspect().snow.elapsed-h<.3,'Скачок времени');f().motion(true);await wait();const r=inspect().snow.elapsed;await wait(200);assert(inspect().snow.elapsed===r&&inspect().snow.reduced,'Reduced motion');f().motion(false);localStorage.setItem(key,JSON.stringify({version:2,foundSecrets:f().bindings.map((b:any)=>b.id),soundEnabled:false,finaleCompleted:true}));await load();await click('Повторить финал');const p=inspect().snow.elapsed;await wait(350);assert(inspect().snow.paused&&inspect().snow.elapsed===p,'Нет паузы');await click('Пропустить')})
 await step('Семь деталей и перетаскивание: праздничный город',async()=>{await accessible('festive',true);assert(inspect().ids.length===7,'Восьмой секрет');await click('Начать заново');await click('Сбросить прогресс');assert(inspect().progress==='0 из 7'&&!inspect().awake.festive,'Сброс')})
 await step('Отказ хранилища не блокирует игру',async()=>{await load('denied');f().tap('lamp-switch');await wait(1900);assert(inspect().progress==='1 из 7'&&inspect().lamps.every((n:number)=>n===2),'Отказ блокирует');assert(child.document.querySelector('.storage-status'),'Нет сообщения')})
 }finally{frame.remove();if(saved===null)localStorage.removeItem(key);else localStorage.setItem(key,saved)}
 result.textContent=report.join('\n')+'\nОшибки: '+JSON.stringify(errors)+'\nВидимость:\n'+JSON.stringify(visibility,null,2)
}
document.querySelector<HTMLButtonElement>('#run')!.onclick=async function(){const button=this as HTMLButtonElement;button.disabled=true;try{await run()}finally{button.disabled=false}}
