import { Howl, Howler } from 'howler'
import { guardedEffectBank, type EffectPort } from './guard'
export { secretAudioUrls } from './secret-urls'
import type { SecretId } from '../../config/secrets/index.ts'

export function createSecretAudio(urls:Partial<Record<SecretId,string>>) {
  const ports:Partial<Record<SecretId,EffectPort>> = {}
  const engine = Howler as typeof Howler & { state?: string; _autoResume?: () => void }
  for(const id of Object.keys(urls) as SecretId[]){
    const url=urls[id]
    if(!url)continue
    const sound = new Howl({ src: [url], preload: true, volume: 0.45 })
    // Howler 2.2.x может дождаться внутреннего resume даже при уже running
    // AudioContext. Не вызываем play, пока оба состояния не готовы;
    // HTML5 fallback может поставить canplaythrough в очередь, поэтому
    // недоступный Web Audio оставляем без звука (игра не блокируется).
    const group = sound as Howl & { _webAudio?: boolean; _playLock?: boolean }
    ports[id] = {
      ready: () => sound.state() === 'loaded' && !!group._webAudio && !group._playLock &&
        Howler.usingWebAudio && Howler.ctx?.state === 'running' && engine.state === 'running',
      play: () => { sound.play() },
      stop: () => { sound.stop() },
      unload: () => { sound.unload() },
    }
  }
  const prepare = (event: Event) => {
    if (!event.isTrusted) return
    try { engine._autoResume?.(); void Howler.ctx?.resume().catch(() => {}) } catch { /* Браузер может отказать. */ }
  }
  document.addEventListener('pointerdown', prepare, true)
  document.addEventListener('keydown', prepare, true)
  const effects=guardedEffectBank(ports)
  return {
    play: effects.play,
    stop: effects.stop,
    dispose() {
      document.removeEventListener('pointerdown', prepare, true)
      document.removeEventListener('keydown', prepare, true)
      effects.dispose()
    }
  }
}
export function createSwitchAudio(url:string){
  const audio=createSecretAudio({'lamp-switch':url})
  return {...audio,play:()=>audio.play('lamp-switch')}
}

export { createSoundscapeAudio } from './soundscape-player'
export { soundscapeAudioUrls } from './soundscape-urls'
