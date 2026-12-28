import './download-report'
import { artSecretBindings, artSecretPosition, type SecretId } from '../../src/entities/winter-town'
const ids=artSecretBindings.map(b=>b.id), key='happy-new-year:art-test'
const result=document.querySelector('#results')!, gallery=document.querySelector('#gallery')!
const wait=(ms=100)=>new Promise<void>(r=>setTimeout(r,ms))
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m)}
let frame: HTMLIFrameElement, child: Window & {artFixture:any}
const f=()=>child.artFixture, s=()=>f().state()
const q=(sel:string)=>child.document.querySelector<HTMLElement>(sel)
const button=(name:string)=>[...child.document.querySelectorAll('button')].find(x=>x.textContent===name)
const mode=()=>q('.island-exploration')?.dataset.finaleMode
const progress=()=>q('.progress p')?.textContent
const inspect=()=>f().inspect()
const pose=()=>inspect().camera
const near=(a:number[],b:number[])=>a.every((n,i)=>Math.abs(n-b[i])<.001)
const samePose=(a:any,b:any)=>near(a.position,b.position)&&near(a.target,b.target)&&Math.abs(a.zoom-b.zoom)<.001
const record=()=>JSON.parse(localStorage.getItem(key)!)
const seed=(found:SecretId[],done=false)=>localStorage.setItem(key,JSON.stringify({version:2,foundSecrets:found,soundEnabled:false,finaleCompleted:done}))
const report:string[]=[], errors:string[]=[]
async function until(fn:()=>boolean,ms=20000){
  const t=performance.now();while(!fn()){if(performance.now()-t>ms)throw Error('Таймаут');await wait(50)}
}
async function load(params=''){
  await new Promise<void>(r=>{frame.onload=()=>r();frame.src='./art-live.html?test&silent&'+params+'&t='+Date.now()})
  child=frame.contentWindow as typeof child
  child.addEventListener('error',e=>errors.push(e.message))
  child.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
  await until(()=>{try{return !!f()&&!!s().controls&&s().gl.info.render.frame>0}catch{return false}})
  const canvas=s().controls.domElement,release=canvas.releasePointerCapture.bind(canvas)
  canvas.releasePointerCapture=(id:number)=>{if(canvas.hasPointerCapture(id))release(id)}
  await wait(100)
}
function tap(id:SecretId){
  for(const polar of [1.1,1.3,.8])for(let i=0;i<24;i++){
    f().pose(i*Math.PI/12,polar,1)
    if(f().point(id)){f().tap(id);return}
  }
  throw Error('Нет видимой детали '+id)
}
async function click(name:string){
  const b=button(name);assert(b,'Нет кнопки '+name);b!.focus();b!.click();await wait()
}
async function capture(label:string){
  const data=await f().capture(),img=document.createElement('img');img.src=data;img.title=label;img.alt=label
  const a=document.createElement('a');a.download=label+'.png';a.href=data;a.append(img);gallery.append(a)
}
function festive(){
  const o=inspect()
  assert(mode()==='festive'&&progress()==='7 из 7'&&q('.finale-greeting')?.textContent?.includes('С Новым годом, Frontend Universe!'),'Нет итогового состояния')
  assert(['dim','wave','decorations','star','islands','camera'].every(k=>o.visual[k]===1),'Не завершены каналы')
  assert(ids.every(id=>o.awake.levels[id]===1),'Не завершены локальные реакции')
  assert(s().controls.enabled&&button('Повторить финал')&&button('Начать заново')&&!button('Пропустить')&&!q('.hint-button'),'Команды festive')
  assert(o.plays===0,'Автозвук при выключенном звуке/restore')
  return o.camera
}
async function run(){
 const saved=localStorage.getItem(key);report.length=0;errors.length=0;gallery.replaceChildren()
 frame=document.createElement('iframe');document.body.append(frame)
 const step=async(name:string,fn:()=>Promise<void>)=>{try{await fn();report.push('PASS '+name)}catch(e){report.push('FAIL '+name+': '+e)}result.textContent=report.join('\n')}
 try{
  if(!location.search.includes('input'))for(const id of ids)await step('Последний секрет '+id+' — подготовка, источник, итог',async()=>{
    seed(ids.filter(x=>x!==id));await load()
    assert(mode()==='exploring'&&progress()==='6 из 7'&&!button('Повторить финал'),'Финал раньше 7')
    tap(id);await until(()=>mode()==='playing');assert(progress()==='7 из 7'&&!s().controls.enabled,'Нет lock')
    assert(!button('Начать заново')&&!button('Повторить финал')&&!q('.hint-button'),'Лишние команды в playing')
    assert(child.document.activeElement===button('Пропустить'),'Фокус не на пропуске')
    assert(record().foundSecrets.at(-1)===id&&!record().finaleCompleted,'Седьмая находка не сохранена')
    const o=inspect();assert(near(o.visual.source,artSecretPosition(id)),'Неверный источник')
    assert(o.visual.preparation!==undefined&&o.visual.active===false,'Нет отдельной подготовки')
    assert(o.awake.levels[id]<1,'Реакция уже завершилась')
    if(id==='weathercock'){
      f().hidden(true);const before=inspect().visual.preparation;await wait(600);f().hidden(false);await wait(100)
      assert(inspect().visual.preparation-before<450,'Скачок после hidden')
    }
    await until(()=>{const v=inspect().visual;return v.active&&v.wave>.22&&v.wave<.89},9000)
    await capture('wave-'+id)
    if(id==='lamp-switch'){await until(()=>mode()==='festive',15000)}else await click('Пропустить')
    const end=festive();assert(record().finaleCompleted,'Нет отметки завершения')
    if(id==='lamp-switch'){await load();assert(samePose(end,festive()),'Reload после полного финала')}
  })
  if(!location.search.includes('input'))await step('Восстановление во время реакции, подготовки и повтора; итоговый ракурс',async()=>{
    seed(['woodpile']);await load();assert(mode()==='exploring'&&inspect().awake.levels.woodpile===1,'Не восстановлена реакция')
    tap('bakery-bell');await load();assert(inspect().awake.levels['bakery-bell']===1,'Reload реакции')
    seed(ids.slice(0,-1));await load();tap(ids.at(-1)!);await until(()=>mode()==='playing');await load()
    const target=festive();assert(record().finaleCompleted,'Restore не нормализован')
    f().pose(-1.5,1.2,1.1);const before=pose();await click('Повторить финал')
    assert(mode()==='playing'&&near(before.position,pose().position),'Replay не начат из текущего ракурса')
    assert(record().finaleCompleted&&ids.every(id=>inspect().awake.levels[id]===1),'Replay изменил прогресс/реакции')
    await load();assert(samePose(target,festive()),'Reload replay: ракурс')
    await capture('restored-finale')
  })
  if(!location.search.includes('input'))await step('Пропуск в подготовке, reduced motion, повтор, подтверждение и сброс',async()=>{
    seed(ids.slice(0,-1));await load();tap(ids.at(-1)!);await until(()=>mode()==='playing');await click('Пропустить');const target=festive()
    f().pose(2,1.2,1);const previous=pose()
    const savedBefore=JSON.stringify(record())
    await click('Начать заново')
    const dialog=child.document.querySelector<HTMLDialogElement>('dialog.confirm-dialog[open]')
    assert(dialog&&child.document.activeElement===button('Отмена')&&!s().controls.enabled,'Модальность, безопасный фокус или блокировка камеры')
    assert(JSON.stringify(record())===savedBefore&&progress()==='7 из 7','Открытие подтверждения изменило прогресс')
    await click('Отмена')
    assert(!child.document.querySelector('dialog[open]')&&child.document.activeElement===button('Начать заново')&&s().controls.enabled,'Отмена не вернула управление и фокус')
    assert(mode()==='festive'&&samePose(previous,pose())&&JSON.stringify(record())===savedBefore,'Отмена изменила сцену')
    await click('Начать заново');child.document.querySelector('dialog[open]')!.dispatchEvent(new Event('cancel',{cancelable:true}));await wait()
    assert(!child.document.querySelector('dialog[open]')&&progress()==='7 из 7','Escape не отменил сброс')
    await click('Повторить финал');await click('Пропустить');assert(samePose(target,festive()),'Пропуск replay: ракурс')
    f().motion(true);await click('Повторить финал');await until(()=>mode()==='festive');assert(samePose(target,festive()),'Reduced: ракурс')
    frame.style.width='980px';await wait(300);await click('Начать заново');await click('Сбросить прогресс')
    assert(mode()==='exploring'&&progress()==='0 из 7'&&!record().soundEnabled&&record().foundSecrets.length===0,'Сброс не сработал')
    assert(near(pose().position,[9,8,12])&&Math.abs(pose().zoom-1)<.001,'Исходный ракурс не восстановлен')
    assert(ids.every(id=>inspect().awake.levels[id]===0),'Реакции не очищены')
    await load();assert(progress()==='0 из 7','Сброс не сохранён')
    for(const id of ids){tap(id);await wait(100)}
    await until(()=>mode()==='playing');await click('Пропустить');festive()
  })
  if(!location.search.includes('input'))await step('Запрет хранилища, частичный сброс и новая находка',async()=>{
    await load('denied');assert(progress()==='0 из 7'&&q('.storage-status'),'Нет предупреждения')
    tap('woodpile');await until(()=>progress()==='1 из 7')
    await click('Начать заново');await click('Сбросить прогресс')
    assert(progress()==='0 из 7'&&q('.storage-status'),'Сброс при отказе')
    tap('lamp-switch');await until(()=>progress()==='1 из 7')
    await click('Звук: включён')
    for(const id of ids.filter(id=>id!=='lamp-switch')){tap(id);await wait(100)}
    await until(()=>mode()==='playing');await click('Пропустить')
    assert(mode()==='festive'&&progress()==='7 из 7'&&q('.storage-status'),'Финал при отказе хранения')
    await click('Повторить финал');await click('Пропустить')
    assert(mode()==='festive'&&progress()==='7 из 7','Повтор при отказе хранения')
    await click('Начать заново');await click('Сбросить прогресс');assert(progress()==='0 из 7'&&button('Звук: выключен'),'Сброс полного результата при отказе')
  })
  await step('Клавиши и незавершённый указатель при lock, звук, фокус и повторный ввод',async()=>{
    seed(ids,true);await load();festive()
    const area=q('.scene')!,canvas=s().gl.domElement
    const pointer=(type:string,x:number,y:number,id=81)=>canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:id,clientX:x,clientY:y}))
    const rect=canvas.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2
    area.focus();area.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await wait(250)
    const previous=pose()
    pointer('pointerdown',x,y)
    button('Повторить финал')!.click()
    await until(()=>mode()==='playing')
    assert(!s().controls.enabled&&child.document.activeElement===button('Пропустить'),'Блокировка или фокус')
    assert(!button('Начать заново')&&!button('Повторить финал'),'Конфликт команд')
    pointer('pointermove',x+70,y)
    area.focus();area.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,repeat:true}))
    await click('Звук: выключен');assert(record().soundEnabled,'Звук недоступен при playing')
    await click('Звук: включён');assert(!record().soundEnabled,'Mute не сохранён')
    await click('Пропустить');const target=festive()
    assert(child.document.activeElement===button('Повторить финал'),'Фокус после skip')
    pointer('pointerup',x+70,y);pointer('pointermove',x+100,y)
    area.focus();area.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,repeat:true}))
    await wait(300);assert(samePose(target,pose()),'Старый жест/удержание изменили итоговый ракурс')
    child.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}))
    area.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await wait(300)
    child.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}))
    assert(!samePose(target,pose()),'Новый клавиатурный ввод не работает')
    tap('lamp-switch');await wait(100);assert(progress()==='7 из 7'&&mode()==='festive','Новый клик после lock')
    await click('Повторить финал');await click('Пропустить');festive()
    assert(!samePose(previous,target),'Нет изменения ракурса')
  })
  await step('Нет старых команд и ошибок браузера',async()=>{
    assert(!child.document.body.textContent?.includes('Показать прототип финала')&&!child.document.body.textContent?.includes('Вернуться к исследованию'),'Старые команды')
    assert(!errors.length,errors.join('; '))
  })
 }finally{if(saved===null)localStorage.removeItem(key);else localStorage.setItem(key,saved);frame.remove();result.textContent=report.join('\n')+'\nЗавершено.'}
}
document.querySelector<HTMLButtonElement>('#run')!.onclick=()=>void run()
