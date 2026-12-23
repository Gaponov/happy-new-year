import { awaken, decodeProgress, encodeProgress, initialProgress } from '../../../entities/greeting-progress/index.ts'
import { greetingKey, readStorage, writeStorage, type StoragePort } from '../../../shared/lib/storage/index.ts'
export type AwakeningAudio = { play: () => void; stop: () => void }
export function createAwakening(getStorage: () => StoragePort, now: () => number = Date.now) {
  const stored = readStorage(getStorage, greetingKey)
  let progress = initialProgress()
  let status = stored.failed ? 'Прогресс может не сохраниться после перезагрузки.' : ''
  if (!stored.failed) {
    try { progress = decodeProgress(stored.value) }
    catch { status = 'Сохранение не удалось восстановить. Исследование начнётся заново.' }
  }
  let snapshot = { progress, startedAt: null as number | null, status }
  let audio: AwakeningAudio | null = null
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach(listener => listener())
  const save = () => {
    const saved = writeStorage(getStorage, greetingKey, encodeProgress(snapshot.progress))
    snapshot = { ...snapshot, status: saved ? '' : 'Прогресс может не сохраниться после перезагрузки.' }
  }
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    attachAudio: (port: AwakeningAudio | null) => { audio = port },
    select: (id: string) => {
      const result = awaken(snapshot.progress, id)
      if (!result.discovered) return false
      snapshot = { ...snapshot, progress: result.progress }
      save() // Запись завершается до визуального события и звука.
      snapshot = { ...snapshot, startedAt: now() }
      if (snapshot.progress.soundEnabled) { try { audio?.play() } catch { /* Звук не блокирует находку. */ } }
      emit()
      return true
    },
    toggleSound: () => {
      snapshot = { ...snapshot, progress: { ...snapshot.progress, soundEnabled: !snapshot.progress.soundEnabled } }
      if (!snapshot.progress.soundEnabled) { try { audio?.stop() } catch { /* Не блокируем интерфейс. */ } }
      save(); emit()
    },
  }
}
