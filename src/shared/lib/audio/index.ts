import { Howl, Howler } from 'howler'
import { guardedEffect } from './guard'
export function createSwitchAudio(url: string) {
  const sound = new Howl({ src: [url], preload: true, volume: 0.45 })
  const prepare = (event: Event) => {
    if (!event.isTrusted) return
    try { void Howler.ctx?.resume().catch(() => {}) } catch { /* Браузер может отказать. */ }
  }
  document.addEventListener('pointerdown', prepare, true)
  document.addEventListener('keydown', prepare, true)
  const effect = guardedEffect({
    ready: () => sound.state() === 'loaded' && (!Howler.usingWebAudio || Howler.ctx?.state === 'running'),
    play: () => { sound.play() },
    stop: () => { sound.stop() },
    unload: () => { sound.unload() },
  })
  return {
    play: effect.play,
    stop: effect.stop,
    dispose() {
      document.removeEventListener('pointerdown', prepare, true)
      document.removeEventListener('keydown', prepare, true)
      effect.dispose()
    },
  }
}
