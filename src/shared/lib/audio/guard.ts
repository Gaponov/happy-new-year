export type EffectPort = { ready: () => boolean; play: () => void; stop: () => void; unload: () => void }
/** Отклик существует только внутри текущего жеста: очередь/повтор после unlock отсутствуют. */
export function guardedEffect(port: EffectPort) {
  let disposed = false
  return {
    play() { if (!disposed && port.ready()) { try { port.play() } catch { /* Находка уже засчитана. */ } } },
    stop() { if (!disposed) port.stop() },
    dispose() { if (!disposed) { disposed = true; port.unload() } },
  }
}
