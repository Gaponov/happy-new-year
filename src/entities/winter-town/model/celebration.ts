import type { Point } from './layout'
export type Celebration = {
  active: boolean; elapsed: number; dim: number; wave: number; decorations: number
  star: number; islands: number; camera: number; reduced: boolean; source: Point; preparation?: number
}
export const sleepingTown = (): Celebration => ({ active: false, elapsed: 0, dim: 1, wave: 0, decorations: 0, star: 0, islands: 0, camera: 0, reduced: false, source: [-0.75, 0.8, 2.8] })
export type CelebrationSource = { current: Celebration }
