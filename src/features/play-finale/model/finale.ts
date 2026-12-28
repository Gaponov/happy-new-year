import { sleepingTown, type Celebration } from '../../../entities/winter-town/state.ts'
export const duration = 12_000
const starStart = 8000, islandsEnd = 10500
export const smooth = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t) }
export function visualAt(elapsed: number, reduced = false, source = sleepingTown().source): Celebration {
  const wave = smooth((elapsed - 2800) / 2400)
  return { active: true, elapsed, reduced, source, dim: 1 - 0.65 * smooth(elapsed / 1000) * (1 - wave), wave,
    decorations: smooth((elapsed - 5200) / 2800), star: smooth((elapsed - starStart) / 900),
    islands: smooth((elapsed - 8500) / 2000), camera: smooth(elapsed / 2800) }
}
export function createFinale() {
  let snapshot = { mode: 'exploring' as 'exploring' | 'playing' | 'festive', phase: '', run: 0 }
  const visual = { current: sleepingTown() }
  const listeners = new Set<() => void>()
  let elapsed = 0, last: number | null = null, hidden = false, reduced = false, preparation = 0
  let source = sleepingTown().source
  const publish = (next: typeof snapshot) => { snapshot = next; listeners.forEach(fn => fn()) }
  const current = (run: number) => run === snapshot.run
  const finish = (run = snapshot.run) => {
    if (!current(run) || snapshot.mode !== 'playing') return false
    elapsed = preparation + duration; last = null; visual.current = visualAt(duration, reduced, source)
    publish({ ...snapshot, mode: 'festive', phase: 'Город поднялся к звёздам' })
    return true
  }
  const begin = (minimize: boolean, origin: Celebration['source'], delay: number) => {
    elapsed = 0; last = null; reduced = minimize; source = [...origin]
    preparation = minimize ? 0 : Math.max(0, delay)
    visual.current = preparation ? { ...sleepingTown(), source, preparation: 0 } :
      minimize ? { ...visualAt(duration, true, source), dim: 0.35 } : visualAt(0, false, source)
    publish({ mode: 'playing', phase: preparation ? 'Последний секрет найден' : minimize ? 'Город просыпается' : 'Выбираем праздничный ракурс', run: snapshot.run + 1 })
    return true
  }
  return {
    visual,
    getSnapshot: () => snapshot,
    audioCue: () => {
      const v=visual.current
      const phase = snapshot.mode !== 'playing' || v.reduced ? 'quiet' :
        !v.active ? 'preparing' : v.elapsed < starStart ? 'score' :
        v.elapsed < islandsEnd ? 'chime' : 'after'
      return {phase,elapsedMs:v.elapsed} as const
    },
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } },
    start: (minimize: boolean, origin = sleepingTown().source, delay = 0) =>
      snapshot.mode === 'exploring' && begin(minimize, origin, delay),
    restore: (origin: Celebration['source'], minimize = false) => {
      if (snapshot.mode !== 'exploring') return false
      source = [...origin]; reduced = minimize; elapsed = duration; preparation = 0; last = null
      visual.current = visualAt(duration, reduced, source)
      publish({ mode: 'festive', phase: 'Город поднялся к звёздам', run: snapshot.run + 1 })
      return true
    },
    replay: (minimize: boolean) => snapshot.mode === 'festive' && begin(minimize, source, 0),
    tick: (now: number, run = snapshot.run) => {
      if (!current(run) || snapshot.mode !== 'playing' || hidden) return
      if (last !== null) elapsed += Math.max(0, now - last)
      last = now
      if (elapsed < preparation) {
        visual.current = { ...sleepingTown(), source, preparation: elapsed }
        return
      }
      const time = elapsed - preparation
      if (time >= (reduced ? 200 : duration)) { finish(run); return }
      visual.current = reduced ? { ...visualAt(duration, true, source), dim: 0.35 + 0.65 * smooth(time / 200) } : visualAt(time, false, source)
      const phase = reduced ? 'Город просыпается' : time < 2800 ? 'Выбираем праздничный ракурс' : time < 5200 ? 'Волна света' : time < starStart ? 'Город наряжается' : time < islandsEnd ? 'К звёздам' : 'Праздничный мир'
      if (phase !== snapshot.phase) publish({ ...snapshot, phase })
    },
    skip: finish,
    setReduced: (value: boolean, run = snapshot.run) => { if (current(run) && value && snapshot.mode === 'playing') { reduced = true; finish(run) } },
    setHidden: (value: boolean) => { hidden = value; last = null },
    reset: () => {
      if (snapshot.mode === 'playing') return false
      elapsed = 0; preparation = 0; last = null; visual.current = sleepingTown()
      publish({ mode: 'exploring', phase: '', run: snapshot.run + 1 }); return true
    },
  }
}
export type Finale = ReturnType<typeof createFinale>
