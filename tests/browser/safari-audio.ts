import { Howl, Howler } from 'howler'
import { createSoundscapeAudio, soundscapeAudioUrls, secretAudioUrls } from '../../src/shared/lib/audio'
import type { SoundscapeState } from '../../src/shared/lib/audio/soundscape'
import './download-report'
const out=document.querySelector<HTMLElement>('#results')!,status=document.querySelector<HTMLElement>('#status')!
const engine=Howler as typeof Howler & {state?:string;_audioUnlocked?:boolean;_howls:Array<Howl & {_src:string;_webAudio:boolean;_playLock:boolean}>}
const errors:string[]=[], snapshots:unknown[]=[]
const state:Omit<SoundscapeState,'unlocked'|'visible'>={enabled:true,sceneReady:true,mode:'exploring',run:0,phase:'quiet',elapsedMs:0}
const audio=createSoundscapeAudio({tracks:soundscapeAudioUrls(import.meta.env.BASE_URL),effects:secretAudioUrls(import.meta.env.BASE_URL),readState:()=>state})
const name=(h:typeof engine._howls[number])=>String(h._src).split('/').at(-1)
for(const h of engine._howls)for(const e of ['loaderror','playerror'] as const)h.on(e,(_id,msg)=>errors.push(name(h)+': '+e+' '+msg))
const sample=(label:string)=>{
 const ctx=Howler.ctx
 snapshots.push({label,visibility:document.visibilityState,focus:document.hasFocus(),webAudio:Howler.usingWebAudio,codecWav:Howler.codecs('wav'),context:ctx?.state,sampleRate:ctx?.sampleRate,currentTime:ctx?.currentTime,engine:engine.state,unlocked:engine._audioUnlocked,groups:engine._howls.map(h=>({file:name(h),state:h.state(),webAudio:h._webAudio,locked:h._playLock,playing:h.playing(),duration:h.duration()})),errors:[...errors]})
 out.textContent=snapshots.map(x=>JSON.stringify(x)).join('\n\n')
}
const run=document.querySelector<HTMLButtonElement>('#run')!
run.onclick=()=>{
 run.disabled=true;state.enabled=true;audio.sync();sample('нажатие')
 status.textContent='Проверяем воспроизведение…'
 setTimeout(()=>{sample('после 1 секунды')},1000)
 setTimeout(()=>{sample('после 3 секунд');status.textContent='Готово. '+engine._howls.filter(h=>h.playing()).length+' каналов воспроизводятся · '+(Howler.ctx?.state??'нет контекста')+' · '+document.visibilityState;run.disabled=false},3000)
}
document.querySelector<HTMLButtonElement>('#stop')!.onclick=()=>{state.enabled=false;audio.sync();status.textContent='Остановлено'}
sample('до жеста')
status.textContent='Нажмите «Проверить звук».'
window.addEventListener('pagehide',()=>audio.dispose())
