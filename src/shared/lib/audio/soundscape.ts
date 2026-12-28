/** Чистый контракт между игровым временем и транспортом. Не зависит от React/Howler. */
export type SoundscapePhase = 'quiet' | 'preparing' | 'score' | 'chime' | 'after'
export type SoundscapeState = {
  enabled: boolean
  unlocked: boolean
  visible: boolean
  sceneReady: boolean
  mode: 'exploring' | 'playing' | 'festive'
  run: number
  phase: SoundscapePhase
  elapsedMs: number
}
export type SoundscapeIntent = {
  audible: boolean
  pause: boolean
  music: 'background' | 'finale'
  offsetSeconds: number
  chime: boolean
  clearEvents: boolean
}
export function createSoundscapeModel() {
  let previous: SoundscapeState | undefined
  let consumedRun: number | undefined
  return {
    update(state: SoundscapeState): SoundscapeIntent {
      const audible = state.enabled && state.unlocked && state.visible && state.sceneReady
      const wasAudible = !!previous && previous.enabled && previous.unlocked && previous.visible && previous.sceneReady
      const duringFinale = state.mode === 'playing' && ['score', 'chime', 'after'].includes(state.phase)
      const finale = duringFinale || state.mode === 'festive'
      const sameRun = previous?.run === state.run
      // Событие существует только в момент входа в фазу. Если звук недоступен,
      // этот запуск всё равно считается обработанным — догоняющего звонка нет.
      const atChime = state.mode === 'playing' && state.phase === 'chime'
      const chime = atChime && state.elapsedMs < 8_500 && sameRun && previous?.phase === 'score' &&
        consumedRun !== state.run && audible && wasAudible
      if (atChime || state.phase === 'after' || state.mode === 'festive') consumedRun = state.run
      const clearEvents = !audible || (!!previous && (
        (state.mode !== 'playing' && previous.mode === 'playing') ||
        (!sameRun && state.mode !== 'playing') ||
        (!sameRun && previous.mode === 'festive')
      ))
      previous = {...state}
      return {
        audible,
        pause: state.enabled && state.unlocked && state.sceneReady && !state.visible,
        music: finale ? 'finale' : 'background',
        // В праздничном мире не привязываем музыку к остановившимся часам анимации.
        offsetSeconds: duringFinale ? Math.max(0, state.elapsedMs / 1000) : 0,
        chime,
        clearEvents,
      }
    },
  }
}
