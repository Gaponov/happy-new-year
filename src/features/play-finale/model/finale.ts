import { sleepingTown, type Celebration } from '../../../entities/winter-town/state.ts'
export const duration = 12_000
export const smooth = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t) }
export function visualAt(elapsed: number, reduced = false, source = sleepingTown().source): Celebration {
  const wave = smooth((elapsed - 2800) / 2400)
  return { active: true, elapsed, reduced, source, dim: 1 - 0.65 * smooth(elapsed / 1000) * (1 - wave), wave,
    decorations: smooth((elapsed - 5200) / 2800), star: smooth((elapsed - 8000) / 900),
    islands: smooth((elapsed - 8500) / 2000), camera: smooth(elapsed / 2800) }
}
export function createFinale() {
  let snapshot = { mode: 'exploring' as 'exploring' | 'playing' | 'festive', phase: '', run: 0 }
  const visual = { current: sleepingTown() }
  const listeners = new Set<() => void>()
  let elapsed = 0, last: number | null = null, hidden = false, reduced = false
  let source = sleepingTown().source
  const publish = (next: typeof snapshot) => { snapshot = next; listeners.forEach(fn => fn()) }
  const finish = () => {
    if (snapshot.mode !== 'playing') return
    elapsed = duration; last = null; visual.current = visualAt(duration, reduced, source)
    publish({ ...snapshot, mode: 'festive', phase: 'Город поднялся к звёздам' })
  }
  return {
    visual,
    getSnapshot: () => snapshot,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } },
    start: (minimize: boolean, origin = sleepingTown().source) => {
      if (snapshot.mode !== 'exploring') return false
      elapsed = 0; last = null; reduced = minimize; source = [...origin]
      visual.current = minimize ? { ...visualAt(duration, true, source), dim: 0.35 } : visualAt(0, false, source)
      publish({ mode: 'playing', phase: minimize ? 'Город просыпается' : 'Выбираем праздничный ракурс', run: snapshot.run + 1 })
      return true
    },
    tick: (now: number) => {
      if (snapshot.mode !== 'playing' || hidden) { last = null; return }
      if (last !== null) elapsed += Math.max(0, now - last)
      last = now
      if (elapsed >= (reduced ? 200 : duration)) { finish(); return }
      visual.current = reduced ? { ...visualAt(duration, true, source), dim: 0.35 + 0.65 * smooth(elapsed / 200) } : visualAt(elapsed, false, source)
      const phase = reduced ? 'Город просыпается' : elapsed < 2800 ? 'Выбираем праздничный ракурс' : elapsed < 5200 ? 'Волна света' : elapsed < 8000 ? 'Город наряжается' : elapsed < 10500 ? 'К звёздам' : 'Праздничный мир'
      if (phase !== snapshot.phase) publish({ ...snapshot, phase })
    },
    skip: finish,
    setReduced: (value: boolean) => { if (value && snapshot.mode === 'playing') { reduced = true; finish() } },
    setHidden: (value: boolean) => { hidden = value; last = null },
    reset: () => {
      if (snapshot.mode !== 'festive') return false
      elapsed = 0; last = null; visual.current = sleepingTown()
      publish({ ...snapshot, mode: 'exploring', phase: '' }); return true
    },
  }
}
export type Finale = ReturnType<typeof createFinale>
