import type { SecretId } from '../../../shared/config/secrets/index.ts'

export const hintDelay = 30_000

export type HintInput = {
  found: readonly SecretId[]
  candidates: readonly SecretId[]
  generation: number
  exploring: boolean
  visible: boolean
}

export type HintClock = {
  lastAt: number
  elapsed: number
  running: boolean
  enabled: boolean
  visible: boolean
  foundKey: string
  generation: number
  candidate: SecretId | null
  opened: SecretId | null
}

export const nextHint = (candidates: readonly SecretId[], found: readonly SecretId[]) =>
  candidates.find(id => !found.includes(id)) ?? null

export function createHintClock(input: HintInput, now: number): HintClock {
  const candidate = nextHint(input.candidates, input.found)
  const enabled = input.exploring && candidate !== null
  return {
    lastAt: now, elapsed: 0, running: enabled && input.visible, enabled, visible: input.visible,
    foundKey: input.found.join(','), generation: input.generation, candidate, opened: null,
  }
}

// Вызывается при смене видимости/режима/прогресса и по истечении остатка.
// Сначала учитываем интервал предыдущего режима; скрытые интервалы не накапливаются.
export function updateHintClock(clock: HintClock, input: HintInput, now: number): HintClock {
  const lastAt = Math.max(now, clock.lastAt)
  const foundKey = input.found.join(',')
  const reset = foundKey !== clock.foundKey || input.generation !== clock.generation
  const candidate = nextHint(input.candidates, input.found)
  const enabled = input.exploring && candidate !== null
  const elapsed = reset ? 0 : Math.min(hintDelay, clock.elapsed + (clock.running ? lastAt - clock.lastAt : 0))
  return {
    lastAt, elapsed, running: enabled && input.visible, enabled, visible: input.visible, foundKey,
    generation: input.generation, candidate,
    opened: !reset && enabled && clock.opened && !input.found.includes(clock.opened) ? clock.opened : null,
  }
}

export const hintAvailable = (clock: HintClock) => clock.enabled && clock.elapsed >= hintDelay
export const hintRemaining = (clock: HintClock) => Math.max(0, hintDelay - clock.elapsed)

export function requestHint(clock: HintClock): HintClock {
  if (!hintAvailable(clock) || !clock.visible || !clock.candidate || clock.opened) return clock
  return { ...clock, opened: clock.candidate }
}
