import { secretIds } from '../../src/shared/config/secrets/index.ts'
import './download-report'
const result=document.querySelector('#results')!,key='happy-new-year:interface-test'
const frame=document.createElement('iframe');document.body.append(frame)
const wait=(ms=100)=>new Promise<void>(r=>setTimeout(r,ms))
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m)}
let child:Window & {artFixture:any}
const f=()=>child.artFixture,s=()=>f().state()
const q=(sel:string)=>child.document.querySelector<HTMLElement>(sel)!
const b=(name:string)=>Array.from(child.document.querySelectorAll('button')).find(el=>el.textContent===name)!
const mode=()=>q('.island-exploration').dataset.finaleMode
const progress=()=>q('.progress p').textContent
const seed=(found:readonly string[],done=false)=>localStorage.setItem(key,JSON.stringify({version:2,foundSecrets:found,soundEnabled:false,finaleCompleted:done}))
const until=async(fn:()=>boolean,ms=20000)=>{const start=performance.now();while(!fn()){if(performance.now()-start>ms)throw Error('Таймаут');await wait(50)}}
async function load(params=''){
  await new Promise<void>(r=>{frame.onload=()=>r();frame.src='./art-live.html?interface-test&silent&'+params+'&t='+Date.now()})
  child=frame.contentWindow as typeof child
  await until(()=>{try{return !!s().controls&&s().gl.info.render.frame>0}catch{return false}})
  await wait(150)
}
async function resize(w:number,h:number){
  frame.style.width=w+'px';frame.style.height=h+'px';await wait(350)
  assert(child.document.documentElement.scrollWidth<=child.innerWidth,'Горизонтальный overflow '+w)
  const rect=q('.scene').getBoundingClientRect()
  assert(rect.width>=260&&rect.height>=250&&s().size.width>0,'Невидимая сцена')
  assert(q('.resource-credits').getBoundingClientRect().width>0,'Нет титров')
  const targets=Array.from(child.document.querySelectorAll<HTMLElement>('.exploration-sidebar button,.resource-credits > button'))
  assert(targets.every(el=>el.getBoundingClientRect().height>=44),'Маленькая кнопка')
  return [s().size.width,s().size.height]
}
async function click(name:string){const el=b(name);assert(el,'Нет '+name);el.focus();el.click();await wait()}
async function credits(){
  const before=localStorage.getItem(key)
  await click('Титры и источники')
  const panel=q('#resource-credits-panel')
  assert(!panel.hidden&&panel.querySelectorAll('a').length===7,'Титры или ссылки')
  const link=panel.querySelector('a')!;link.focus()
  link.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
  await wait()
  assert(panel.hidden&&child.document.activeElement===b('Титры и источники'),'Escape / фокус')
  await click('Титры и источники');await click('Закрыть титры')
  assert(panel.hidden&&child.document.activeElement===b('Титры и источники'),'Закрытие / фокус')
  assert(before===localStorage.getItem(key),'Титры изменили сохранение')
}
async function keyCamera(){
  const area=q('.scene');area.focus();const before=f().inspect().camera
  assert(child.getComputedStyle(area).outlineStyle==='none','Рамка вокруг сцены при фокусе')
  for(const key of ['ArrowRight','+']){
    area.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
    await wait(250);child.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true}))
    await wait()
  }
  const after=f().inspect().camera
  assert(Math.abs(before.position[0]-after.position[0])>.01&&after.zoom>before.zoom,'Клавиатурная камера')
  assert(child.getComputedStyle(area).outlineStyle==='none','Рамка при клавиатурном управлении')
  assert(child.getComputedStyle(q('.keyboard-focus-hint')).display!=='none','Не видна подсказка клавиатурного фокуса')
  area.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'mouse'}));await wait()
  assert(child.getComputedStyle(q('.keyboard-focus-hint')).display==='none','Подсказка остаётся при мыши')
}
async function touch(){
  const canvas=s().gl.domElement as HTMLCanvasElement
  const r=canvas.getBoundingClientRect(),x=r.left+r.width*.5,y=r.top+r.height*.5
  const before=f().inspect().camera,found=progress()
  // Synthetic PointerEvent: native capture requires a hardware pointer; keep OrbitControls' pointer handlers active.
  const capture=canvas.setPointerCapture,release=canvas.releasePointerCapture
  canvas.setPointerCapture=()=>{};canvas.releasePointerCapture=()=>{}
  const ev=(type:string,id:number,X:number,Y:number)=>canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:id,clientX:X,clientY:Y,button:0,buttons:type==='pointerup'?0:1,isPrimary:id===11}))
  try{
    ev('pointerdown',11,x,y);ev('pointermove',11,x+60,y);ev('pointerup',11,x+60,y);await wait(250)
    const turned=f().inspect().camera
    assert(Math.abs(turned.position[0]-before.position[0])>.01,'Нет touch-вращения')
    ev('pointerdown',11,x-30,y);ev('pointerdown',12,x+30,y);ev('pointermove',11,x-65,y);ev('pointermove',12,x+65,y);ev('pointerup',11,x-65,y);ev('pointerup',12,x+65,y);await wait(250)
    assert(Math.abs(f().inspect().camera.zoom-turned.zoom)>.01,'Нет pinch')
    assert(progress()===found,'Ложная находка touch')
  }finally{canvas.setPointerCapture=capture;canvas.releasePointerCapture=release}
}
const report:string[]=[]
async function step(name:string,fn:()=>Promise<unknown>){try{const data=await fn();report.push('PASS '+name+(data?' '+JSON.stringify(data):''))}catch(e){report.push('FAIL '+name+': '+String(e))}result.textContent=report.join('\n')}
document.querySelector<HTMLButtonElement>('#run')!.onclick=async()=>{
  report.length=0;result.textContent='RUN';seed([])
  frame.style.width='1280px';frame.style.height='850px';await load()
  await step('Титры до финала, Escape, сохранение',credits)
  await step('Клавиатурная камера',keyCamera)
  await step('Портрет 390×844 → альбом 844×390 → низкий 1280×600',async()=>{
    const sizes=[];for(const [w,h] of [[390,844],[844,390],[1280,600]])sizes.push(await resize(w,h))
    child.scrollTo(0,child.document.documentElement.scrollHeight);await wait()
    assert(child.scrollY>0,'Нет прокрутки');child.scrollTo(0,0);await resize(390,844)
    return sizes
  })
  await step('Touch: вращение, pinch, нет случайной находки',touch)
  await step('Reduced: реакция и снег',async()=>{
    f().motion(true);await wait();assert(!s().controls.enableDamping,'Инерция при reduced')
    assert(f().inspect().snow.reduced,'Снег не остановлен')
    // Первый секрет: диагностический выбор ракурса; только в стенде.
    for(let i=0;i<24;i++){f().pose(i*Math.PI/12,1.1,1);if(f().point('lamp-switch'))break}
    f().tap('lamp-switch');await wait(250)
    assert(progress()==='1 из 7'&&f().inspect().awake.levels['lamp-switch']===1,'Реакция не завершена')
    assert(f().inspect().plays===0,'Звук выключен')
  })
  seed(secretIds,true);await load('reduced')
  await step('Festive: титры и поздравление на узком экране',async()=>{
    await resize(390,844);assert(mode()==='festive'&&progress()==='7 из 7','Не восстановлен финал')
    const scene=q('.scene').getBoundingClientRect(),greeting=q('.finale-greeting').getBoundingClientRect()
    assert(greeting.top>=scene.bottom-.1&&greeting.height>0,'Поздравление перекрывает canvas')
    await credits()
    const complete=()=>['dim','wave','decorations','star','islands','camera'].every(k=>f().inspect().visual?.[k]===1)
    await until(complete)
    await click('Повторить финал');await until(()=>mode()==='festive'&&complete()&&s().controls.enabled)
    await wait(150)
    assert(s().controls.enabled&&progress()==='7 из 7','Не возвращено управление')
    assert(child.document.activeElement===q('.finale-greeting'),'Поздравление не получило фокус')
    await resize(844,390)
    assert(q('.finale-greeting').getBoundingClientRect().top>=q('.scene').getBoundingClientRect().bottom-.1,'Перекрытие landscape')
  })
  await step('Обычный финал: блокировка, пропуск, итог и сохранение фокуса титров',async()=>{
    f().motion(false);await wait();await click('Повторить финал')
    assert(mode()==='playing'&&!s().controls.enabled&&child.document.activeElement===b('Пропустить'),'Блокировка или фокус пропуска')
    await click('Титры и источники')
    const link=q('#resource-credits-panel a');link.focus()
    // Полный финал, не закрывая титры.
    await until(()=>mode()==='festive',25000)
    assert(child.document.activeElement===link,'Финал перехватил фокус титров')
    const visual=f().inspect().visual
    assert(['dim','wave','decorations','star','islands','camera'].every(k=>visual[k]===1)&&s().controls.enabled&&progress()==='7 из 7','Обычный итог не совпал')
    await click('Закрыть титры')
    await click('Повторить финал');await click('Пропустить');await until(()=>mode()==='festive')
    assert(child.document.activeElement===q('.finale-greeting')&&s().controls.enabled,'Пропуск не вернул фокус и управление')
  })
  result.textContent+='\nDONE'
}
