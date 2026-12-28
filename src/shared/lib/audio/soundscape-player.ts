import { Howl, Howler } from 'howler'
import type { SecretId } from '../../config/secrets/index.ts'
import { createSoundscapeModel, type SoundscapeState } from './soundscape'
import { soundscapeTracks, type SoundscapeTrack } from './soundscape-urls'
type LiveState = Omit<SoundscapeState,'unlocked'|'visible'>
type Channel = SoundscapeTrack | SecretId
type Group = { sound:Howl; id?:number; paused:boolean; failed:boolean; fadeTimer?:ReturnType<typeof setTimeout>; volume:number }
type Options = { tracks:Partial<Record<SoundscapeTrack,string>>; effects:Partial<Record<SecretId,string>>; readState:()=>LiveState }
const engine=Howler as typeof Howler & { state?:string; _autoResume?:()=>void }
const running=()=>!!Howler.usingWebAudio && Howler.ctx?.state==='running' && engine.state==='running'
const safe=(action:()=>void)=>{try{action()}catch{/* Недоступный звук не блокирует игру. */}}
const transition=350

/** Один владелец всех 11 Howl; синхронизация по живому игровому состоянию, без очереди one-shot. */
export function createSoundscapeAudio({tracks,effects,readState}:Options) {
  const groups=new Map<Channel,Group>()
  const model=createSoundscapeModel()
  let disposed=false, gesture=false, scheduled=false, syncing=false, registered=false
  let previousState:LiveState|undefined
  let context:AudioContext|undefined
  const get=(id:Channel)=>groups.get(id)
  const ready=(g:Group|undefined):g is Group=>!!g&&!g.failed&&g.sound.state()==='loaded'&&
    !!(g.sound as Howl & {_webAudio?:boolean})._webAudio&&!(g.sound as Howl & {_playLock?:boolean})._playLock&&running()
  const clearFade=(g:Group)=>{if(g.fadeTimer!==undefined){clearTimeout(g.fadeTimer);g.fadeTimer=undefined}}
  const stop=(g:Group)=>{clearFade(g);g.id=undefined;g.paused=false;safe(()=>{g.sound.stop()})}
  const fadeOut=(g:Group)=>{
    if(g.id===undefined||g.fadeTimer!==undefined)return
    if(g.paused||!g.sound.playing(g.id)){stop(g);return}
    const id=g.id
    safe(()=>g.sound.fade(g.sound.volume(id) as number,0,transition,id))
    g.fadeTimer=setTimeout(()=>{g.fadeTimer=undefined;if(g.id===id)stop(g)},transition)
  }
  const pause=(g:Group)=>{
    if(g.id===undefined||g.paused)return
    if(g.fadeTimer!==undefined){stop(g);return}
    g.paused=true;safe(()=>{g.sound.pause(g.id)})
  }
  const start=(g:Group|undefined,offset=0,fade=true)=>{
    if(!ready(g))return false
    const id=g.id
    try {
      if(id!==undefined&&g.fadeTimer!==undefined&&!g.paused&&g.sound.playing(id)){
        clearFade(g);g.sound.fade(g.sound.volume(id) as number,g.volume,transition,id);return true
      }
      if(id!==undefined&&!g.paused&&g.sound.playing(id))return true
      if(id!==undefined&&g.paused){
        if(offset>0){stop(g)}else{
          g.paused=false;g.sound.volume(fade?0:g.volume,id);g.sound.play(id)
          if(fade)g.sound.fade(0,g.volume,transition,id);return true
        }
      }
      g.sound.volume(fade?0:g.volume)
      const created=g.sound.play()
      g.id=created;g.paused=false
      if(offset>0.08)g.sound.seek(Math.min(offset,Math.max(0,g.sound.duration()-0.05)),created)
      if(fade)g.sound.fade(0,g.volume,transition,created)
      return true
    } catch {stop(g);g.failed=true;return false}
  }
  const foleyGroups=()=>Object.keys(effects).map(id=>get(id as SecretId)).filter((g):g is Group=>!!g)
  const balance=()=>{
    const active=foleyGroups().filter(g=>g.id!==undefined&&g.sound.playing(g.id))
    for(const g of active){const id=g.id!;safe(()=>{g.sound.volume(.45/active.length,id)})}
  }
  const clearEvents=()=>{for(const g of [...foleyGroups(),get('chime')])if(g?.id!==undefined)stop(g)}
  const stopAll=()=>{for(const g of groups.values())stop(g)}
  function sync(){
    if(disposed||syncing)return
    syncing=true
    try {
      const current=readState()
      if(current.sceneReady && current.enabled && !registered) preload()
      // При новом run предыдущий фрагмент не может продолжаться, даже если
      // пользователь тут же повторил финал во время fade-out.
      if(previousState && ((current.mode==='playing' && previousState.run!==current.run) ||
        (previousState.mode==='playing' && current.mode!=='playing'))) {
        const g=get('finale')
        if(g)stop(g)
      }
      previousState={...current}
      const intent=model.update({...current,unlocked:gesture&&running(),visible:!document.hidden})
      if(intent.clearEvents)clearEvents()
      if(!intent.audible){
        for(const track of ['background','finale','wind'] as const){const g=get(track);if(g){if(intent.pause)pause(g);else if(g.id!==undefined)stop(g)}}
        return
      }
      // Если финальный файл ещё не готов, не прерываем доступный фон.
      const finale=intent.music==='finale'&&intent.offsetSeconds<12&&ready(get('finale'))
      const desired=finale?'finale':'background'
      const other=desired==='finale'?'background':'finale'
      const old=get(other)
      if(old){if(old.paused)stop(old);else fadeOut(old)}
      start(get(desired),finale?intent.offsetSeconds:0)
      start(get('wind'))
      if(intent.chime)start(get('chime'),0,false)
    }catch{/* Ошибки медиа не распространяются на игру. */}finally{syncing=false}
  }
  function schedule(){
    if(disposed||scheduled)return
    scheduled=true;queueMicrotask(()=>{scheduled=false;sync()})
  }
  const stateChange=()=>schedule()
  const register=(id:Channel,url:string,volume:number,loop:boolean)=>{
    try{
      const sound=new Howl({src:[url],format:['wav'],preload:true,loop,volume:0})
      const g:Group={sound,volume,paused:false,failed:false}
      groups.set(id,g)
      sound.on('load',schedule);sound.on('unlock',schedule);sound.on('resume',schedule)
      sound.on('loaderror',()=>{g.failed=true;stop(g);schedule()})
      sound.on('playerror',()=>{g.failed=true;stop(g);schedule()})
      sound.on('end',(ended:number)=>{if(!loop&&g.id===ended){g.id=undefined;g.paused=false;if(id in effects)balance()}})
    }catch{/* Остальные ресурсы остаются доступны. */}
  }
  function preload(){
    // Не тратим сеть и декодирование до фактического кадра и при выключенном звуке.
    // После первого включения держим все реакции готовыми, чтобы не догонять находки.
    registered=true
    for(const [id,url] of Object.entries(effects))if(url)register(id as SecretId,url,.45,false)
    for(const [id,url] of Object.entries(tracks)){const t=soundscapeTracks[id as SoundscapeTrack];if(t&&url)register(id as Channel,url,t.volume,t.loop)}
    if(gesture)resume()
  }
  function resume(){
    try{
      engine._autoResume?.()
      if(context!==Howler.ctx){context?.removeEventListener('statechange',stateChange);context=Howler.ctx;context?.addEventListener('statechange',stateChange)}
      // Промис разрешения не содержит разовых команд, только перечитывает актуальный режим.
      void context?.resume().then(schedule,()=>{})
    }catch{/* Запрещённое браузером аудио допустимо. */}
  }
  const prepare=(event:Event)=>{
    if(disposed||!event.isTrusted)return
    gesture=true
    resume()
    sync()
  }
  document.addEventListener('pointerdown',prepare,true)
  document.addEventListener('keydown',prepare,true)
  document.addEventListener('click',prepare,true)
  document.addEventListener('visibilitychange',sync)
  sync()
  return {
    sync,
    play(id:SecretId){
      if(disposed)return
      try{
        const s=readState()
        if(!s.enabled||!s.sceneReady||document.hidden||!gesture||!running())return
        const g=get(id)
        if(start(g,0,false))balance()
      }catch{/* Прогресс уже сохранён. */}
    },
    stop:stopAll,
    dispose(){
      if(disposed)return
      disposed=true
      document.removeEventListener('pointerdown',prepare,true)
      document.removeEventListener('keydown',prepare,true)
      document.removeEventListener('click',prepare,true)
      document.removeEventListener('visibilitychange',sync)
      context?.removeEventListener('statechange',stateChange)
      stopAll()
      for(const g of groups.values())safe(()=>{g.sound.off();g.sound.unload()})
      groups.clear()
    },
  }
}
