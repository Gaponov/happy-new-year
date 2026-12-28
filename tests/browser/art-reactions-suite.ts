import './download-report'
import {secretIds,type SecretId} from '../../src/shared/config/secrets/index.ts'
import {reactionDurations} from '../../src/entities/winter-town/model/art-runtime.ts'
const result=document.querySelector('#results')!,key='happy-new-year:art-test'
const wait=(ms=100)=>new Promise<void>(r=>setTimeout(r,ms))
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m)}
let frame:HTMLIFrameElement,child:Window & {artFixture:any}
const f=()=>child.artFixture,s=()=>f().state(),inspect=()=>f().inspect()
const report:string[]=[],views:unknown[]=[],errors:string[]=[]
const frames: {label:string;src:string}[]=[]
async function snapshot(label:string){
 const src=await f().capture()
 assert(src.length>10000,'Пустой кадр: '+label)
 frames.push({label,src})
}
async function gallery(){
 const canvas=document.createElement('canvas'),w=640,h=450
 canvas.width=w*3;canvas.height=h*Math.ceil(frames.length/3)
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#101b2c';ctx.fillRect(0,0,canvas.width,canvas.height)
 for(const [i,frame] of frames.entries()){
   const img=new Image();img.src=frame.src;await img.decode()
   const x=i%3*w,y=Math.floor(i/3)*h,scale=Math.min(w/img.width,(h-32)/img.height)
   ctx.fillStyle='#eee';ctx.font='20px monospace';ctx.fillText(frame.label,x+12,y+24)
   ctx.drawImage(img,x+(w-img.width*scale)/2,y+32,img.width*scale,img.height*scale)
 }
 const output=document.querySelector('#gallery')!;output.replaceChildren(canvas)
 canvas.style.maxWidth='100%'
 const link=document.querySelector<HTMLAnchorElement>('#frames')!
 link.href=canvas.toDataURL('image/jpeg',.92);link.hidden=false
}
async function until(fn:()=>boolean,ms=20000){const t=performance.now();while(!fn()){if(performance.now()-t>ms)throw Error('Таймаут');await wait(50)}}
async function load(q=''){
 await new Promise<void>(r=>{frame.onload=()=>r();frame.src='./art-live.html?test&silent&'+q+'&t='+Date.now()})
 child=frame.contentWindow as typeof child
 child.addEventListener('error',e=>errors.push(e.message));child.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
 await until(()=>{try{return !!child.artFixture&&!!s().controls&&s().gl.info.render.frame>0}catch{return false}})
 const canvas=s().controls.domElement,release=canvas.releasePointerCapture.bind(canvas)
 canvas.releasePointerCapture=(id:number)=>{if(canvas.hasPointerCapture(id))release(id)}
 await wait(150)
}
function findView(id:SecretId,label:string){
 let first:{angle:number;polar:number}|null=null,blocked=false
 for(const polar of [1.1,1.3,.8])for(let i=0;i<24;i++){
   const angle=i*Math.PI/12;f().pose(angle,polar,1)
   if(f().point(id)){first??={angle,polar}}else blocked=true
 }
 assert(first,'Недоступна деталь '+id+' / '+label)
 views.push({id,label,view:first,hasOccludedView:blocked})
 f().pose(first!.angle,first!.polar,1)
 return first!
}
const go=(v:{angle:number;polar:number})=>f().pose(v.angle,v.polar,1)
const level=(id:SecretId)=>inspect().awake.levels[id] as number
const progress=()=>inspect().progress as string
const tap=(id:SecretId,drag=false)=>{
 // Подвижный объект может скрыть первоначальную точку; ищем открытый ракурс,
 // не обходя raycaster. Между проверкой и синтетическим жестом нет ожидания.
 if(!f().point(id))findView(id,'reposition')
 f().tap(id,drag)
}
const node=(name:string)=>{const o=s().scene.getObjectByName(name);assert(o,'Нет объекта '+name);return o}
const near=(a:number,b:number)=>Math.abs(a-b)<.00001
function houseLighting(id:'keeper'|'first-house'|'bakery',lit:boolean,garlandsLit=lit){
 const emissions:number[]=[],bulbs:number[]=[]
 node('art-object-'+id).traverse((o:any)=>{
   if(o.name==='house-window-glass')emissions.push(o.material.emissiveIntensity)
   if(o.parent?.name==='keeper-study-garland'&&o.userData.bulb!==undefined)bulbs.push(o.material.emissiveIntensity)
 })
 assert(emissions.length>0&&emissions.every(v=>lit?near(v,.9):near(v,0)),id+': окна')
 assert(bulbs.length===34&&bulbs.every(v=>garlandsLit?near(v,1.8):near(v,0)),id+': гирлянды')
}

const bulbs=()=>Array.from(node('fir-bulb-instances').geometry.getAttribute('instanceGlow').array as Float32Array)
const treePose=()=>JSON.stringify([node('fir-branches-0').scale.toArray(),...node('art-fir-garland').children.slice(0,2).map((o:any)=>o.morphTargetInfluences),Array.from(node('fir-bulb-instances').instanceMatrix.array)])
const echoSignature=(id:SecretId)=>{
 const material=(o:any)=>o.material.emissiveIntensity as number
 switch(id){
  case 'lamp-switch': return [material(node('art-object-lamp-0').getObjectByName('lantern-bulb'))]
  case 'woodpile': return [node('stove-fire').scale.y,node('chimney-smoke').children[0].position.y]
  case 'bakery-bell':return [node('art-bakery-bell').children.at(-1).rotation.z]
  case 'weathercock':return [node('weathercock-axis').rotation.y]
  case 'tree-plug':return bulbs()
  case 'mitten':return [node('snowman-waving-arm').rotation.z]
  case 'frozen-bell':return [node('art-frozen-bell').children[0].rotation.z,material(node('stream-glints').children[0])]
 }
}
const equal=(a:number[],b:number[])=>a.length===b.length&&a.every((x,i)=>near(x,b[i]))
function finalGeometry(id:SecretId){
 switch(id){
  case 'lamp-switch':assert(inspect().lamps.every((n:number)=>n===2)&&near(inspect().signs['keeper-sign'].emission,level('weathercock')*1.35)&&near(inspect().signs['entrance-arch-sign'].emission,1.35),'Лампы/подсветка арки/независимость вывески');break
  case 'woodpile':assert(node('stove-fire').visible&&near(node('stove-fire').scale.y,1)&&node('chimney-smoke').visible,'Огонь/дым');houseLighting('first-house',true);break
  case 'weathercock':assert(near(node('weathercock-axis').rotation.y,1.25)&&node('roof-snow-pieces').children.every((o:any)=>o.position.y<-2),'Флюгер/снег');assert(node('art-object-keeper').getObjectByName('art-weathercock')===node('art-weathercock')&&!node('art-object-first-house').getObjectByName('art-weathercock'),'Родитель флюгера');houseLighting('keeper',true);assert(near(inspect().signs['keeper-sign'].emission,1.35),'Подсветка букв и рамки');break
  case 'bakery-bell':assert(near(node('bakery-shutter--1').rotation.y,-2)&&near(node('bakery-shutter-1').rotation.y,2)&&node('bakery-pastries').visible,'Ставни/выпечка');houseLighting('bakery',true);break
  case 'tree-plug':assert(bulbs().every(n=>near(n,1))&&(inspect().mode==='festive'||!node('art-fir-star').visible),'Гирлянда/звезда');break
  case 'mitten':assert(node('snowman-body').visible&&near(node('snowman-body').position.y,0)&&near(node('snowman-waving-arm').rotation.z,1.15),'Снеговик/рука');break
  case 'frozen-bell':assert(!node('ice-cracks').visible&&!node('art-frozen-bell').children[1].visible&&node('stream-glints').visible,'Лёд/блики')
   node('art-bridge').traverse((o:any)=>{if(o.name==='bridge-ice-layer')assert(!o.visible,'Лёд на настиле');if(o.name==='bridge-garland-bulb')assert(near(o.material.emissiveIntensity,2),'Гирлянда моста')});break
 }
}
const click=async(text:string)=>{const b=[...child.document.querySelectorAll('button')].find(x=>x.textContent===text);assert(b,'Нет кнопки '+text);b!.click();await wait(150)}
function interrupted(id:SecretId,multi:boolean){
 const p=f().point(id);assert(p,'Деталь закрыта')
 const canvas=s().gl.domElement
 const dispatch=(type:string,pointerId:number)=>canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId,pointerType:'touch',clientX:p.x,clientY:p.y}))
 dispatch('pointerdown',61)
 if(multi){dispatch('pointerdown',62);dispatch('pointerup',62);dispatch('pointerup',61)}
 else dispatch('pointercancel',61)
}
async function run(){
 const saved=localStorage.getItem(key);report.length=0;views.length=0;errors.length=0;frames.length=0;document.querySelector('#gallery')!.replaceChildren();document.querySelector<HTMLAnchorElement>('#frames')!.hidden=true
 frame=document.createElement('iframe');document.body.append(frame)
 const step=async(name:string,fn:()=>Promise<void>)=>{try{await fn();report.push('PASS '+name)}catch(e){report.push('FAIL '+name+': '+e)}result.textContent=report.join('\n')}
 try{
 await step('Спящий город: 7 доступных деталей, drag/cancel/multitouch не меняют прогресс',async()=>{
   await load('reset');assert(progress()==='0 из 7','Начальный прогресс')
   for(const id of secretIds){const v=findView(id,'sleeping');tap(id,true);await wait();go(v);interrupted(id,false);await wait();go(v);interrupted(id,true);await wait();assert(progress()==='0 из 7','Жест активировал '+id)}
   assert(inspect().lamps.every((n:number)=>n===0),'Фонари не спят');houseLighting('keeper',false);houseLighting('first-house',false);houseLighting('bakery',false);assert(inspect().signs['keeper-sign'].emission===0&&inspect().signs['entrance-arch-sign'].emission===0,'Вывески не спят')
 })
 await step('Семь реакций: реальные выборы, промежуточный и конечный уровни, повтор и независимость',async()=>{
   await load('reset')
   const order:SecretId[]=['woodpile','weathercock','bakery-bell','tree-plug','mitten','frozen-bell','lamp-switch']
   for(const [i,id] of order.entries()){
     const v=findView(id,'before activation'),before=progress(),pose=id==='tree-plug'?treePose():null;await snapshot(id+' / до');tap(id)
     await until(()=>progress()!==before)
     assert(progress()===`${i+1} из 7`,'Неверный счётчик')
     await until(()=>level(id)>0)
     assert(level(id)<1,'Промежуточный кадр не подтверждён: '+id)
     if(id==='tree-plug'){
       await until(()=>level(id)>=.35)
       const g=bulbs();assert(g[0]>.9&&g[63]===0&&g.every((n,j)=>j===0||n<=g[j-1]),'Порядок спирали')
       assert(treePose()===pose&&!node('art-fir-star').visible,'Гирлянда меняет геометрию')
     }
     await until(()=>level(id)>=.5);await snapshot(id+' / реакция');await wait(reactionDurations[id]+150)
     assert(level(id)===1,'Не дошёл до результата '+id);finalGeometry(id);await snapshot(id+' / итог')
     for(const other of secretIds)assert(level(other)===(order.slice(0,i+1).includes(other)?1:0),'Зависимость '+other)
     if(i<6){
       houseLighting('keeper',order.slice(0,i+1).includes('weathercock'));assert(near(inspect().signs['keeper-sign'].emission,order.slice(0,i+1).includes('weathercock')?1.35:0),'Вывеска горит до флюгера')
       houseLighting('first-house',order.slice(0,i+1).includes('woodpile'))
       houseLighting('bakery',order.slice(0,i+1).includes('bakery-bell'))
     }
     if(i<6){go(v);if(!f().point(id))findView(id,'active');tap(id);await wait();assert(progress()===`${i+1} из 7`,'Повтор зачёлся')}
   }
   assert(inspect().lamps.every((n:number)=>n===2),'Фонари')
   assert(inspect().mode==='playing','Седьмая находка не запустила финал')
   assert(s().scene.getObjectByName('stream-glints').visible,'Нет бликов')
 })
 await step('Перезагрузка: все 7 состояний восстановлены, другой порядок первого дома',async()=>{
   await load()
   assert(progress()==='7 из 7'&&secretIds.every(id=>level(id)===1),'Восстановление');for(const id of secretIds)finalGeometry(id)
   for(const id of secretIds)findView(id,'restored')
   await load('reset');findView('weathercock','reverse');tap('weathercock');await wait(2000)
   assert(level('weathercock')===1&&level('woodpile')===0,'Флюгер пробудил поленницу');finalGeometry('weathercock');assert(!node('chimney-smoke').visible&&!node('stove-fire').visible,'Огонь/дым без поленницы');houseLighting('first-house',false);houseLighting('bakery',false);assert(inspect().lamps.every((n:number)=>n===0)&&inspect().signs['entrance-arch-sign'].emission===0,'Флюгер включил дорожные фонари или арку')
   findView('woodpile','reverse');tap('woodpile');await wait(1800);await load()
   assert(level('weathercock')===1&&level('woodpile')===1,'Две реакции не восстановлены');houseLighting('keeper',true);houseLighting('first-house',true);houseLighting('bakery',false)
 })
 await step('Reduced motion: найденная деталь сразу в постоянном состоянии',async()=>{
   await load('reset&reduced');findView('mitten','reduced');tap('mitten');await until(()=>level('mitten')===1)
   assert(progress()==='1 из 7','Reduced прогресс')
 })
 await step('Праздничные детали доступны, повтор не меняет счётчик',async()=>{
   localStorage.setItem(key,JSON.stringify({version:2,foundSecrets:secretIds,soundEnabled:false,finaleCompleted:true}))
   await load();assert(inspect().mode==='festive','Нет восстановленного финала')
   assert(node('art-fir-garland').children.slice(0,2).every((o:any)=>near(o.morphTargetInfluences[0],1)),'Нет morph креплений')
   for(const id of secretIds){
     const v=findView(id,'festive');tap(id,true);await wait();go(v);await wait(100)
     const baseline=echoSignature(id),plays=inspect().plays,storage=localStorage.getItem(key)
     tap(id);await until(()=>!equal(echoSignature(id),baseline),750);await snapshot(id+' / праздничный отклик')
     tap(id);await wait(1100);assert(equal(echoSignature(id),baseline),'Не вернулась поза '+id);await snapshot(id+' / праздничный итог')
     assert(progress()==='7 из 7'&&inspect().plays===plays&&localStorage.getItem(key)===storage,'Праздничный повтор изменил состояние '+id)
     f().motion(true);await wait(100);tap(id);await wait(300);assert(equal(echoSignature(id),baseline),'Reduced motion: отклик '+id);f().motion(false);await wait(100)
   }
   assert(inspect().ids.length===7,'Неверное число деталей')
   await click('Повторить финал');await click('Пропустить')
   assert(progress()==='7 из 7','Повтор сбросил находки')
 })
 }finally{frame.remove();if(saved===null)localStorage.removeItem(key);else localStorage.setItem(key,saved)}
 if(frames.length)await gallery()
 result.textContent=report.join('\n')+'\nКадров: '+frames.length+'\nОшибки: '+JSON.stringify(errors)+'\nРакурсы:\n'+JSON.stringify(views,null,2)
}
document.querySelector<HTMLButtonElement>('#run')!.onclick=async function(){const b=this as HTMLButtonElement;b.disabled=true;try{await run()}finally{b.disabled=false}}
