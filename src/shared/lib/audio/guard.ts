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

/** Отдельный отклик для каждого ID; отсутствующий эффект не заменяется другим. */
export function guardedEffectBank<Id extends string>(ports: Partial<Record<Id,EffectPort>>) {
  const effects = new Map<Id,ReturnType<typeof guardedEffect>>()
  for(const id of Object.keys(ports) as Id[]){
    const port=ports[id]
    if(port)effects.set(id,guardedEffect(port))
  }
  return {
    play(id:Id){effects.get(id)?.play()},
    stop(){for(const effect of effects.values())try{effect.stop()}catch{/* Остальные звуки тоже должны остановиться. */}},
    dispose(){for(const effect of effects.values())try{effect.dispose()}catch{/* Освободить остальные ресурсы. */}},
  }
}
