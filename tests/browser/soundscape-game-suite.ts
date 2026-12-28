import { Howl, Howler } from 'howler'
import { secretIds, type SecretId } from '../../src/shared/config/secrets/index.ts'
import { createSoundscapeAudio, soundscapeAudioUrls, secretAudioUrls } from '../../src/shared/lib/audio'
import type { SoundscapeState } from '../../src/shared/lib/audio/soundscape'

// Запускается только в игровой fixture-странице с отдельным сохранением.
const f=()=> (window as any).artFixture
const engine=Howler as typeof Howler & {_howls:Array<Howl & {_src:string}>;state:string}
const groups=()=>engine._howls
const id=(h:Howl & {_src:string})=>h._src.split('/').at(-1)!.replace(/\.wav$/,'')
const group=(name:string)=>groups().find(h=>id(h)===name)
const playing=(name:string)=>!!group(name)?.playing()
const count=(name:string)=>events.filter(e=>e===name).length
const events:string[]=[], lines:string[]=[], errors:string[]=[]
const assert=(ok:unknown,msg:string)=>{if(!ok)throw Error(msg)}
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms))
async function until(fn:()=>boolean,ms=12000){const t=performance.now();while(!fn()){if(performance.now()-t>ms)throw Error('Таймаут '+engine.state+'/'+Howler.ctx?.state+' '+JSON.stringify(events));await wait(40)}}
const panel=document.createElement('section')
panel.style.cssText='position:fixed;z-index:90;top:8px;left:8px;max-width:560px;max-height:85vh;overflow:auto;background:#102036;color:#fff;padding:12px;font:13px monospace'
panel.innerHTML='<button id="soundscape-run" disabled>Проверить звуковой цикл 07</button><button id="soundscape-failure" disabled>Проверить отказ аудио</button><button id="soundscape-save">Скачать протокол</button><pre id="soundscape-report" style="white-space:pre-wrap"></pre>'
document.body.append(panel)
const run=panel.querySelector<HTMLButtonElement>('#soundscape-run')!, fail=panel.querySelector<HTMLButtonElement>('#soundscape-failure')!, report=panel.querySelector('pre')!
const log=()=>report.textContent=lines.join('\n')+'\nСобытия: '+JSON.stringify(events)+'\nОшибки: '+JSON.stringify(errors)
panel.querySelector<HTMLButtonElement>('#soundscape-save')!.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([report.textContent??''],{type:'text/plain'}));a.download='soundscape-game-07.txt';a.click();URL.revokeObjectURL(a.href)}
window.addEventListener('error',e=>errors.push(e.message))
window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
const step=async(name:string,fn:()=>Promise<void>|void)=>{try{await fn();lines.push('PASS '+name)}catch(e){lines.push('FAIL '+name+' '+e)}log()}
const button=(name:string)=>[...document.querySelectorAll<HTMLButtonElement>('button')].find(x=>x.textContent===name)!
const toggle=()=>document.querySelector<HTMLButtonElement>('.sound-toggle')!.click()
const mode=()=>document.querySelector<HTMLElement>('.island-exploration')?.dataset.finaleMode
const progress=()=>document.querySelector('.progress p')?.textContent
const tap=(id:SecretId)=>{
 for(const polar of [1.1,1.3,.8])for(let i=0;i<24;i++){
  f().pose(i*Math.PI/12,polar,1)
  if(f().point(id)){f().tap(id);return}
 }
 throw Error('Нет видимой детали '+id)
}
const allSilent=()=>groups().every(h=>!h.playing())
const attach=()=>groups().forEach(h=>h.on('play',()=>events.push(id(h))))
async function init(){
 try{
  await until(()=>{try{return groups().length===11&&groups().every(h=>h.state()==='loaded')&&f().state().gl.info.render.frame>0}catch{return false}},20000)
  attach()
  const canvas=f().state().controls.domElement,release=canvas.releasePointerCapture.bind(canvas)
  canvas.releasePointerCapture=(n:number)=>{if(canvas.hasPointerCapture(n))release(n)}
  await step('11/11 Howl готовы, до жеста ни одного звука',async()=>{
   assert(allSilent(),'Автозвук')
   for(const h of groups()){const res=await fetch(h._src);assert(res.ok,'HTTP '+h._src);const b=await Howler.ctx.decodeAudioData(await res.arrayBuffer());assert(b.duration>0,'Декодирование '+h._src)}
  })
  run.disabled=false
 }catch(e){lines.push('FAIL init '+e);log()}
}
run.onclick=async()=>{
 run.disabled=true
 await step('Жест разрешает ровно один фон и ветер',async()=>{
  await until(()=>playing('snowfall-background')&&playing('winter-wind'))
  await wait(400);assert(count('snowfall-background')===1&&count('winter-wind')===1,'Дубликат фона')
 })
 if(location.search.includes('fault-only')){
  await step('Отказ play непосредственно при находке: визуальная игра и сохранение работают',async()=>{
   const h=group('lamp-switch')!, original=h.play;h.play=()=>{throw Error('test отказ движка')}
   try{tap('lamp-switch')}finally{h.play=original}
   await until(()=>progress()==='1 из 7'&&f().inspect().awake.levels['lamp-switch']>0)
   assert(playing('snowfall-background'),'Нет реакции или прерван фон')
   const saved=JSON.parse(localStorage.getItem('happy-new-year:greeting')!)
   assert(saved.foundSecrets.includes('lamp-switch'),'Нет сохранённой находки')
   f().unmount();assert(groups().length===0,'Утечка после отказа')
  })
  log();return
 }
 await step('Новая находка, повтор, mute и unmute без позднего Foley',async()=>{
  tap('lamp-switch');await until(()=>count('lamp-switch')===1);tap('lamp-switch')
  toggle();assert(allSilent(),'Mute');tap('woodpile');toggle()
  await until(()=>playing('snowfall-background')&&playing('winter-wind'))
  assert(count('lamp-switch')===1&&count('woodpile')===0&&progress()==='2 из 7','Повтор/поздний звук')
 })
 await step('Скрытие и возврат останавливают и возобновляют фон',async()=>{
  f().hidden(true);assert(allSilent(),'Скрытая вкладка звучит');await wait(150);f().hidden(false)
  await until(()=>playing('snowfall-background')&&playing('winter-wind'))
 })
 await step('Седьмая находка, полноценный финал и один перезвон',async()=>{
  for(const key of secretIds.filter(x=>x!=='lamp-switch'&&x!=='woodpile')){tap(key);await wait(80)}
  await until(()=>mode()==='playing');assert(progress()==='7 из 7','Нет полного прогресса')
  await until(()=>playing('snowfall-finale'),7000);await wait(400)
  assert(!playing('snowfall-background')&&playing('winter-wind'),'Фон не сменился')
  await until(()=>count('finale-chimes')===1,15000)
  const scoreCount=count('snowfall-finale')
  await until(()=>mode()==='festive',15000);await wait(700)
  assert(playing('snowfall-finale')&&!playing('snowfall-background')&&count('snowfall-finale')===scoreCount,'Музыка финала прервалась или перезапустилась')
  assert(count('finale-chimes')===1,'Повторный перезвон')
 })
 await step('Повтор и пропуск до кульминации, reduced без позднего события',async()=>{
  const before=count('finale-chimes');button('Повторить финал').click();await until(()=>playing('snowfall-finale'))
  button('Пропустить').click();await until(()=>mode()==='festive');await wait(500)
  assert(count('finale-chimes')===before&&playing('snowfall-finale'),'Поздний перезвон/финальная музыка: '+JSON.stringify({before,after:count('finale-chimes'),finale:playing('snowfall-finale'),mode:mode()}))
  f().motion(true);button('Повторить финал').click();await until(()=>mode()==='festive')
  assert(count('finale-chimes')===before,'Звон reduced');f().motion(false)
 })
 await step('Размонтирование освобождает все 11 Howl; восстановление festive не имеет автозвука',async()=>{
  f().unmount();assert(groups().length===0,'Утечка Howl')
  f().remount();await until(()=>groups().length===11&&groups().every(h=>h.state()==='loaded'))
  assert(mode()==='festive'&&allSilent(),'Автозвук restore')
  const confirm=window.confirm;window.confirm=()=>true
  try{button('Начать заново').click()}finally{window.confirm=confirm}
  await until(()=>mode()==='exploring');assert(progress()==='0 из 7'&&allSilent()&&document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='true','Reset не сохранил настройку или воспроизвёл музыку до жеста')
  f().unmount();assert(groups().length===0,'Утечка после второго mount')
 })
 log();fail.disabled=false
 // Создаётся до второго настоящего жеста; отсутствует основной фон.
 let live:Omit<SoundscapeState,'visible'|'unlocked'>={enabled:true,sceneReady:true,mode:'exploring',run:0,phase:'quiet',elapsedMs:0}
 const audio=createSoundscapeAudio({tracks:{...soundscapeAudioUrls(import.meta.env.BASE_URL),background:import.meta.env.BASE_URL+'audio/not-found-test.wav'},effects:secretAudioUrls(import.meta.env.BASE_URL),readState:()=>live})
 fail.onclick=async()=>{
  fail.disabled=true
  await step('Недоступная дорожка не мешает ветру/Foley, отказ play не распространяется',async()=>{
   await until(()=>playing('winter-wind')&&group('lamp-switch')?.state()==='loaded')
   assert(!playing('not-found-test'),'Ошибочный ресурс зазвучал')
   const h=group('lamp-switch')!, original=h.play;h.play=()=>{throw Error('test отказ движка')}
   try{audio.play('lamp-switch')}finally{h.play=original}
   live={...live,enabled:false};audio.sync();assert(allSilent(),'Не остановлен звук')
   audio.dispose();assert(groups().length===0,'Утекли Howl при отказе')
  })
  await step('Нет необработанных ошибок JavaScript',()=>assert(!errors.length,JSON.stringify(errors)))
  log()
 }
}
void init()
