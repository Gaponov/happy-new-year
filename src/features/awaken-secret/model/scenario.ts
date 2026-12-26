import {
  awaken, decodeProgress, encodeProgress, initialProgress, finishProgress, resetProgress,
  type Progress, type Discovery,
} from '../../../entities/greeting-progress/index.ts'
import type { SecretId } from '../../../shared/config/secrets/index.ts'
import { greetingKey, readStorage, writeStorage, type StoragePort } from '../../../shared/lib/storage/index.ts'

export type AwakeningAudio = { play: (id: SecretId) => void; stop: () => void }
type Snapshot = {
  progress: Progress
  startedAtBySecret: Readonly<Partial<Record<SecretId, number>>>
  generation: number
  repeat: {id:SecretId;startedAt:number;sequence:number}|null
  status: string
}

const saveWarning = 'Прогресс может не сохраниться после перезагрузки.'
const resetWarning = 'Сброс не удалось сохранить. После перезагрузки может восстановиться прежний прогресс.'

export function createAwakening(getStorage: () => StoragePort, now: () => number = Date.now) {
  const stored = readStorage(getStorage, greetingKey)
  let progress = initialProgress()
  let status = stored.failed ? saveWarning : ''
  if (!stored.failed) {
    try {
      const decoded = decodeProgress(stored.value)
      // Семь сохранённых находок означают готовый результат даже после прерванного финала.
      progress = finishProgress(decoded)
      if (progress !== decoded && !writeStorage(getStorage, greetingKey, encodeProgress(progress))) {
        status = saveWarning
      }
    } catch { status = 'Сохранение не удалось восстановить. Исследование начнётся заново.' }
  }
  let snapshot: Snapshot = { progress, startedAtBySecret: {}, generation: 0, repeat:null, status }
  let audio: AwakeningAudio | null = null
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach(listener => listener())
  const save = (next: Snapshot, warning = saveWarning) => {
    // Запись завершается до визуального события и звука; ошибки не откатывают сессию.
    const saved = writeStorage(getStorage, greetingKey, encodeProgress(next.progress))
    snapshot = { ...next, status: saved ? '' : warning }
  }
  const stopAudio = () => {
    try { audio?.stop() } catch { /* Не блокируем интерфейс. */ }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    attachAudio: (port: AwakeningAudio | null) => { audio = port },
    select: (id: string): Discovery => {
      const result = awaken(snapshot.progress, id)
      if (!result.discovered) return result
      save({
        ...snapshot,
        progress: result.progress,
        startedAtBySecret: { ...snapshot.startedAtBySecret, [result.id]: now() },
      })
      if (snapshot.progress.soundEnabled) {
        try { audio?.play(result.id) } catch { /* Звук не блокирует находку. */ }
      }
      emit()
      return result
    },
    repeat: (id:SecretId) => {
      if(!snapshot.progress.foundSecrets.includes(id))return false
      snapshot={...snapshot,repeat:{id,startedAt:now(),sequence:(snapshot.repeat?.sequence??0)+1}}
      emit()
      return true
    },
    toggleSound: () => {
      save({ ...snapshot, progress: { ...snapshot.progress, soundEnabled: !snapshot.progress.soundEnabled } })
      if (!snapshot.progress.soundEnabled) stopAudio()
      emit()
    },
    settle: () => {
      snapshot = { ...snapshot, startedAtBySecret: {}, repeat: null }
      emit()
    },
    finish: () => {
      const next = finishProgress(snapshot.progress)
      if (next === snapshot.progress) return false
      save({ ...snapshot, progress: next, startedAtBySecret: {}, repeat:null })
      emit()
      return true
    },
    reset: () => {
      save({
        ...snapshot,
        progress: resetProgress(snapshot.progress),
        startedAtBySecret: {},
        generation: snapshot.generation + 1,
        repeat:null,
      }, resetWarning)
      stopAudio()
      emit()
    },
  }
}
