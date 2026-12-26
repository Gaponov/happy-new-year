import './download-report'
import { secrets, type SecretId } from '../../src/entities/winter-town'
const result = document.querySelector('#results')!, key = 'happy-new-year:art-test'
const wait = (ms = 100) => new Promise<void>(r => setTimeout(r, ms))
const assert = (v: unknown, m: string) => { if (!v) throw Error(m) }
let frame: HTMLIFrameElement, child: Window & {artFixture:any}
const f = () => child.artFixture, s = () => f().state()
const q = (selector: string) => child.document.querySelector<HTMLElement>(selector)
const text = (selector:string) => q(selector)?.textContent ?? ''
const hint = () => q('.hint-button') as HTMLButtonElement | null
const camera = () => [...s().camera.position.toArray(), s().camera.zoom] as number[]
const sameCamera = (a:number[],b:number[]) => a.every((v,i)=>Math.abs(v-b[i])<.00001)
const progress = () => text('.progress p')
const report:string[]=[], errors:string[]=[]
async function until(fn:()=>boolean,ms=20000){
  const t=performance.now()
  while(!fn()){if(performance.now()-t>ms)throw Error('Таймаут');await wait(50)}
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
const select = async(id:SecretId,n:number)=>{
  tap(id);await until(()=>progress()===n+' из 7',2500)
  assert(text('.selection').includes(secrets.find(x=>x.id===id)!.name),'Не объявлено название '+id)
  assert(q('.selection')?.getAttribute('aria-live')==='polite','Нет aria-live')
  assert(child.document.activeElement===(n===7?[...child.document.querySelectorAll('button')].find(x=>x.textContent==='Пропустить'):q('.scene')),'Фокус после выбора')
  assert(!hint()&&!text('#hint-message'),'Не скрылась подсказка')
}
async function click(label:string){
  const button=[...child.document.querySelectorAll('button')].find(x=>x.textContent===label)
  assert(button,'Нет кнопки '+label);button!.focus();button!.click();await wait()
}
async function run(){
 const saved=localStorage.getItem(key);report.length=0;errors.length=0
 frame=document.createElement('iframe');document.body.append(frame)
 const step=async(name:string,fn:()=>Promise<void>)=>{
   try{await fn();report.push('PASS '+name)}catch(e){report.push('FAIL '+name+': '+e)}
   result.textContent=report.join('\n')
 }
 try{
  await step('30 секунд непрерывного вращения, подсказка только по запросу, камера и прогресс неизменны',async()=>{
    await load('reset');assert(progress()==='0 из 7'&&!hint()&&!text('#hint-message'),'Начальное состояние')
    assert(text('.search-intro').includes('выключатель'),'Нет стартового ориентира')
    assert(!child.document.body.textContent?.includes('В этой версии доступен один секрет'),'Старая подпись')
    const area=q('.scene')!;area.focus()
    area.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))
    const started=performance.now();let changes=0,previous=camera()
    try{
      while(!hint()){
        if(performance.now()-started>33_000)throw Error('Кнопка не появилась за 30 с')
        await wait(250);const next=camera()
        if(!sameCamera(previous,next))changes++
        previous=next
        if(performance.now()-started<26_000)assert(!hint(),'Кнопка появилась раньше порога')
      }
    }finally{child.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}))}
    assert(changes>30,'Камера не вращалась длительно; изменений '+changes)
    assert(!text('#hint-message')&&progress()==='0 из 7','Подсказка открылась автоматически')
    assert(child.document.activeElement===area,'Появление кнопки перехватило фокус')
    await wait(300)
    const before=camera();hint()!.focus();hint()!.click();await wait(350)
    assert(text('#hint-message').includes('фонарь')&&hint()?.getAttribute('aria-expanded')==='true','Нет ручной подсказки')
    assert(sameCamera(before,camera())&&progress()==='0 из 7','Запрос переместил камеру или зачёл секрет')
    assert(child.document.activeElement===hint(),'Запрос изменил фокус')
    report.push('Вращение: '+Math.round(performance.now()-started)+' мс; изменённых замеров '+changes)
  })
  await step('Первая находка не фонарь; повтор не меняет aria-live и не сбрасывает поиск; скрытая вкладка не учитывается',async()=>{
    await select('woodpile',1)
    assert(!text('.search-intro').includes('выключатель'),'Стартовый ориентир остался')
    await select('lamp-switch',2)
    const begin=performance.now()
    const notice=q('.selection'),message=notice?.textContent
    await wait(12_000);tap('woodpile');await wait(100)
    assert(progress()==='2 из 7'&&q('.selection')===notice&&notice?.textContent===message,'Повтор объявлен новой находкой')
    const remaining=27_000-(performance.now()-begin)
    if(remaining>0)await wait(remaining)
    assert(!hint(),'Подсказка до порога');f().hidden(true);await wait(5_000)
    assert(!hint(),'Скрытые секунды учтены');f().hidden(false)
    await until(()=>!!hint(),8_000)
    assert(!text('#hint-message'),'Автораскрытие после видимости');await click('Подсказка')
    assert(text('#hint-message').includes('пекарни'),'Выбрана уже найденная цель')
    const first=text('#hint-message');await click('Подсказка')
    assert(text('#hint-message')===first,'Повтор запроса сменил ориентир')
  })
  await step('Прогресс до 7/7, новая находка объявляется единожды; после reload нет старого сообщения',async()=>{
    for(const [i,id] of (['bakery-bell','weathercock','tree-plug','mitten','frozen-bell'] as SecretId[]).entries())await select(id,i+3)
    assert(progress()==='7 из 7'&&q('.island-exploration')?.dataset.finaleMode==='playing','Полный прогресс запускает финал')
    assert(!hint()&&!text('#hint-message'),'Подсказка в playing')
    assert(child.document.activeElement?.textContent==='Пропустить','Фокус не на пропуске')
    await click('Пропустить')
    assert(!hint()&&!text('#hint-message'),'Подсказка в festive')
    assert(child.document.activeElement?.textContent==='Повторить финал','Фокус не на повторе')
    assert(q('.progress p')?.getAttribute('aria-label')==='Найдено секретов: 7 из 7','Нет числа в доступном имени')
    assert(q('.sound-toggle')?.getAttribute('aria-pressed')==='false','Нет управления звуком')
    assert(q('#camera-help dl')&&text('#camera-help').includes('Tab'),'Нет инструкции камеры')
    const old=text('.selection');tap('mitten');await wait();assert(text('.selection')===old,'Повтор поменял сообщение')
    await load();assert(progress()==='7 из 7'&&!text('.selection')&&!hint(),'Новая сессия объявляет старую находку или подсказку')
  })
 }finally{frame.remove();if(saved===null)localStorage.removeItem(key);else localStorage.setItem(key,saved)}
 result.textContent=report.join('\n')+'\nОшибки: '+JSON.stringify(errors)
}
document.querySelector<HTMLButtonElement>('#run')!.onclick=async function(){const b=this as HTMLButtonElement;b.disabled=true;try{await run()}finally{b.disabled=false}}
