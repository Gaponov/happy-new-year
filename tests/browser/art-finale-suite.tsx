import './download-report'
import { Vector3 } from 'three'
const result=document.querySelector('#results')!,key='happy-new-year:art-test'
const wait=(ms=100)=>new Promise<void>(r=>setTimeout(r,ms))
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m)}
let frame:HTMLIFrameElement,child:Window & {artFixture:any}
const f=()=>child.artFixture,s=()=>f().state(),v=()=>f().inspect(),mode=()=>v().mode
const report:string[]=[],errors:string[]=[],samples:unknown[]=[]
const show=()=>result.textContent=report.join('\n')
async function until(fn:()=>boolean,ms=20000){const t=performance.now();while(!fn()){if(performance.now()-t>ms)throw Error('Таймаут');await wait(40)}}
async function load(q=''){
 await new Promise<void>(r=>{frame.onload=()=>r();frame.src='./art-live.html?test&silent&'+q+'&t='+Date.now()})
 child=frame.contentWindow as typeof child
 child.addEventListener('error',e=>errors.push(e.message));child.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
 await until(()=>{try{return !!child.artFixture&&!!s().controls&&s().gl.info.render.frame>0}catch{return false}})
 const canvas=s().controls.domElement,release=canvas.releasePointerCapture.bind(canvas)
 canvas.releasePointerCapture=(id:number)=>{if(canvas.hasPointerCapture(id))release(id)}
 await wait(180)
}
const click=async(text:string)=>{const b=[...child.document.querySelectorAll('button')].find(x=>x.textContent===text);assert(b,'Нет кнопки '+text);b!.click();await wait(150)}
const ids=['lamp-switch','woodpile','bakery-bell','weathercock','tree-plug','mitten','frozen-bell']
const seed=(foundSecrets:string[])=>localStorage.setItem(key,JSON.stringify({version:2,foundSecrets,soundEnabled:false,finaleCompleted:foundSecrets.length===7}))
const start=()=>click('Повторить финал'),skip=()=>click('Пропустить')
const tap=(id:string)=>{for(const polar of [1.1,1.3,.8])for(let i=0;i<24;i++){f().pose(i*Math.PI/12,polar,1);if(f().point(id)){f().tap(id);return}}throw Error('Недоступен '+id)}

function fitted(){
 const camera=s().camera,b=f().finaleView.bounds;camera.updateMatrixWorld(true)
 for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]])for(const z of [b.min[2],b.max[2]]){const p=new Vector3(x,y,z).project(camera);assert(Math.abs(p.x)<.9&&Math.abs(p.y)<.9,'Габариты вне кадра '+p.toArray())}
}
const equalPose=(a:any,b:any)=>new Vector3(...a.position).distanceTo(new Vector3(...b.position))<1e-5&&new Vector3(...a.target).distanceTo(new Vector3(...b.target))<1e-5&&Math.abs(a.zoom-b.zoom)<1e-5
function sameResult(expected:string,label:string){
 const actual=f().geometrySnapshot();if(actual===expected)return
 const a=JSON.parse(actual),e=JSON.parse(expected),diff=[]
 for(let i=0;i<Math.max(a.length,e.length);i++)if(JSON.stringify(a[i])!==JSON.stringify(e[i]))diff.push({index:i,expected:e[i],actual:a[i]})
 throw Error(label+': '+JSON.stringify(diff.slice(0,3)))
}
async function run(){
 const saved=localStorage.getItem(key);report.length=0;errors.length=0;samples.length=0
 frame=document.createElement('iframe');document.body.append(frame)
 const step=async(name:string,fn:()=>Promise<void>)=>{try{await fn();report.push('PASS '+name)}catch(e){report.push('FAIL '+name+': '+e)}show()}
 let normal=''
 try{
 await step('Полная последовательность 12 секунд и порядок эффектов',async()=>{
  seed(ids);await load();const t=performance.now();await start();assert(mode()==='playing'&&!s().controls.enabled,'Нет блокировки')
  await wait(1000);assert(v().snow.paused&&v().visual.wave===0&&v().visual.star===0,'Нет начальной паузы');samples.push({phase:'pause',...v()})
  await until(()=>v().visual.elapsed>=3500);assert(v().visual.wave>0&&v().visual.decorations===0,'Волна');fitted();const camera=v().camera;samples.push({phase:'wave',...v()})
  await until(()=>v().visual.elapsed>=6500);assert(v().visual.decorations>0&&v().visual.star===0&&v().visual.islands===0,'Украшения');assert(v().auroraStrength>0,'Сияние не включено');assert(equalPose(camera,v().camera),'Камера движется после волны');const branch=s().scene.getObjectByName('fir-branches-0');assert(branch.scale.x>.92&&branch.scale.x<1.08,'Ветви не раскрываются');samples.push({phase:'decoration',...v()})
  await until(()=>v().visual.elapsed>=9200);assert(v().visual.star===1&&v().visual.islands>0,'Звезда и островки');samples.push({phase:'islands',...v()})
  await until(()=>mode()==='festive');const elapsed=performance.now()-t;assert(elapsed>=11800&&elapsed<15000,'Длительность '+elapsed);await wait(150);fitted();normal=f().geometrySnapshot();assert(s().controls.enabled&&v().ids.length===7,'Нет исследования');samples.push({phase:'final',elapsed,...v()})
 })
 await step('Пропуск в трёх фазах и reduced-motion совпадают с полным результатом',async()=>{
  for(const ms of [100,3500,9000]){await start();await wait(ms);await skip();sameResult(normal,'Пропуск отличается, фаза '+ms);const p=v().camera;await wait(200);assert(equalPose(p,v().camera),'Скачок после разблокировки')}
  await load('reduced');await start();await wait(350);assert(mode()==='festive','Reduced motion');sameResult(normal,'Reduced отличается')
 })
 await step('0/7 и 1/7: нет команды финала; сохранение и фонари без повторной реакции',async()=>{
  for(const found of [false,true]){seed(found?['lamp-switch']:[]);await load();assert(mode()==='exploring'&&v().progress===`${Number(found)} из 7`,'Неверный прогресс');assert(![...child.document.querySelectorAll('button')].some(b=>b.textContent==='Повторить финал'),'Финал до 7');assert(v().lamps.every((n:number)=>n===(found?2:0))&&v().plays===0,'Неверный свет или повторный звук')}
  seed(ids.slice(0,-1));await load();tap(ids.at(-1)!);await until(()=>mode()==='playing');await skip();assert(mode()==='festive'&&v().progress==='7 из 7','Нет игрового запуска')
 })
 await step('Близкий, задний и боковой старт; узкое/широкое окно и resize в финале',async()=>{
  await load()
  for(const angle of [.64,Math.PI,-Math.PI/2]){
   frame.style.width='1280px';await wait(180);f().pose(angle,.8,1.55);await wait(100);const p=v().camera;await start();await wait(450);frame.style.width='650px';await wait(300);await skip();fitted();assert(mode()==='festive','Нет итогового режима');frame.style.width='1450px';await wait(200)
  }
  frame.style.width='1280px';await wait(200)
 })
 await step('Перезагрузка и hidden/reduced во время постановки',async()=>{
  await load();await start();f().hidden(true);const before=v().visual.elapsed;await wait(350);assert(v().visual.elapsed===before,'Скрытый финал идёт');f().hidden(false);await wait(120);assert(v().visual.elapsed-before<300,'Скачок');f().motion(true);await wait(200);assert(mode()==='festive','Настройка не завершила');await load();assert(mode()==='festive'&&v().progress==='7 из 7','Не восстановился праздничный результат')
 })
 await step('Четыре стороны, звезда, островки, семь исходных деталей',async()=>{
  await start();await skip();for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){f().pose(a,1.1,.65);await wait(100);assert(s().scene.getObjectByName('art-fir-star').visible,'Звезда пропала');for(let i=0;i<3;i++)assert(s().scene.getObjectByName('art-floating-island-'+i).visible,'Остров пропал');assert(v().ids.length===7,'Лишние секреты')}
 })
 await step('Ошибки браузера отсутствуют',async()=>assert(errors.length===0,errors.join('; ')))
 }finally{frame.remove();if(saved===null)localStorage.removeItem(key);else localStorage.setItem(key,saved)}
 result.textContent=navigator.userAgent+'\n'+report.join('\n')+'\nОшибки: '+JSON.stringify(errors)+'\nЭтапы:\n'+JSON.stringify(samples,null,2)
}
document.querySelector<HTMLButtonElement>('#run')!.onclick=async function(){const button=this as HTMLButtonElement;button.disabled=true;try{await run()}finally{button.disabled=false}}
