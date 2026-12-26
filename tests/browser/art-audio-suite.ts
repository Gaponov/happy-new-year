import './download-report'
import { Howl, Howler } from 'howler'
import { createSecretAudio, secretAudioUrls } from '../../src/shared/lib/audio'
import { createAwakening } from '../../src/features/awaken-secret'
import { secretIds } from '../../src/shared/config/secrets/index.ts'

const out=document.querySelector('#results')!, urls=secretAudioUrls(import.meta.env.BASE_URL)
const assert=(ok:unknown,message:string)=>{if(!ok)throw Error(message)}
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms))
const engine=Howler as typeof Howler & {_howls: Array<Howl & {_src:string}>;state:string}
const groups=()=>engine._howls.filter(h=>Object.values(urls).includes(h._src))
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
const bank=createSecretAudio(urls)
const report:string[]=[],loaded:unknown[]=[],played:string[]=[],errors:unknown[]=[]
const stored=new Map<string,string>()
const storage=()=>({getItem:(key:string)=>stored.get(key)??null,setItem:(key:string,value:string)=>{stored.set(key,value)}})
const scene=createAwakening(storage)
scene.attachAudio(bank)
const groupId=(h:{_src:string})=>h._src.split('/').at(-1)!.replace(/\.wav$/,'')
groups().forEach(h=>{h.on('play',()=>played.push(groupId(h)));h.on('playerror',(_id,e)=>errors.push(e));h.on('loaderror',(_id,e)=>errors.push(e))})
const until=async(fn:()=>boolean)=>{for(let i=0;i<100;i++){if(fn())return;await wait(30)}throw Error('Таймаут Web Audio: '+engine.state+'/'+Howler.ctx?.state)}
const step=async(title:string,fn:()=>Promise<void>|void)=>{try{await fn();report.push('PASS '+title)}catch(e){report.push('FAIL '+title+': '+String(e))}out.textContent=report.join('\n')}
document.querySelector<HTMLButtonElement>('#run')!.onclick=async function(){
 ;(this as HTMLButtonElement).disabled=true
 try{
 await step('Семь локальных файлов под BASE_URL загружены и декодированы, без автозвука',async()=>{
   await until(()=>groups().length===7&&groups().every(h=>h.state()==='loaded')&&Howler.ctx.state==='running'&&engine.state==='running')
   assert(!played.length,'Автозвук')
   for(const id of secretIds){const url=urls[id];const res=await fetch(url);assert(res.ok,'HTTP '+res.status+' '+url);const bytes=await res.arrayBuffer();const b=await Howler.ctx.decodeAudioData(bytes.slice(0));assert(b.duration>0&&b.duration<2,'Длительность '+id);loaded.push({id,url,status:res.status,bytes:bytes.byteLength,duration:b.duration,channels:b.numberOfChannels})}
 })
 await step('Семь уникальных находок — семь разных событий play, запись до события, повтор без звука',async()=>{
   for(const id of secretIds){const before=played.length;assert(scene.select(id).discovered,'Нет находки '+id);assert(!scene.select(id).discovered,'Дубликат '+id);await until(()=>played.length>before);assert(played.length===before+1&&played.at(-1)===id,'Не тот звук '+id);assert(scene.getSnapshot().progress.foundSecrets.at(-1)===id&&JSON.parse(stored.get('happy-new-year:greeting')!).foundSecrets.at(-1)===id,'Нет сохранённого прогресса')}
   assert(same(played,secretIds),'Неверный порядок звуков')
   scene.finish();for(const id of secretIds)scene.repeat(id);await wait(100);assert(played.length===7,'Праздничные повторные звуки')
 })
 await step('Восстановление — 0 новых вызовов, reset прекращает все активные эффекты',async()=>{
   const restored=createAwakening(storage);restored.attachAudio(bank);assert(restored.getSnapshot().progress.foundSecrets.length===7,'Нет restore');await wait(100);assert(played.length===7,'Звук restore');scene.reset()
   assert(groups().every(h=>!h.playing()),'Остался звук после reset')
   assert(scene.getSnapshot().progress.foundSecrets.length===0,'Нет сброса')
 })
 await step('Mute останавливает длинный эффект; находка при mute и включение звука не проигрываются',async()=>{
   const before=played.length;scene.select('bakery-bell');await until(()=>played.length===before+1)
   const bell=groups().find(h=>groupId(h)==='bakery-bell')!;assert(bell.playing(),'Нет активного колокольчика')
   scene.toggleSound();assert(!bell.playing(),'Mute не остановил звук')
   scene.select('woodpile');scene.toggleSound();await wait(100);assert(played.length===before+1,'Поздний звук при unmute')
 })
 await step('Заблокированный AudioContext — находка сохраняется, после resume нет позднего звука',async()=>{
   scene.reset();const before=played.length;await Howler.ctx.suspend();assert(Howler.ctx.state==='suspended','Не удалось приостановить контекст')
   assert(scene.select('tree-plug').discovered,'Блокировка помешала находке');await Howler.ctx.resume();await wait(250);assert(played.length===before,'Запоздалый звук')
 })
 await step('Размонтирование освобождает семь Howl, останавливает звук и запрещает повтор',async()=>{
   scene.reset();const before=played.length;scene.select('bakery-bell');await until(()=>played.length===before+1);const old=groups();assert(old.some(h=>h.playing()),'Нет активного звука')
   scene.attachAudio(null);bank.dispose();assert(groups().length===0,'Howl не освобождены');assert(old.every(h=>!h.playing()),'Остались активные звуки');bank.play('lamp-switch');await wait(100);assert(played.length===before+1,'Звук освобождённого адаптера')
 })
 await step('Нет ошибок загрузки и воспроизведения',()=>assert(!errors.length,JSON.stringify(errors)))
 }finally{bank.dispose();out.textContent=navigator.userAgent+'\n'+report.join('\n')+'\nРесурсы:\n'+JSON.stringify(loaded,null,2)+'\nСобытия play: '+JSON.stringify(played)+'\nОшибки: '+JSON.stringify(errors)+'\nЗавершено.'}
}
