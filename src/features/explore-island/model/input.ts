export const limits = { minPolar: 35 * Math.PI / 180, maxPolar: 75 * Math.PI / 180, minZoom: 0.8, maxZoom: 1.6 }
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const cameraKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Add', 'Subtract'])
export class KeyboardInput {
  held = new Set<string>()
  press(key: string) { if (cameraKeys.has(key)) this.held.add(key) }
  release(key: string) { this.held.delete(key) }
  clear() { this.held.clear() }
  step(dt: number) {
    const has = (key: string) => Number(this.held.has(key))
    const elapsed = Math.min(dt, 0.05)
    return {
      azimuth: (has('ArrowLeft') - has('ArrowRight')) * elapsed * 1.4,
      polar: (has('ArrowDown') - has('ArrowUp')) * elapsed,
      zoom: Math.exp((has('+') + has('=') + has('Add') - has('-') - has('Subtract')) * elapsed),
    }
  }
}
export class TapGesture {
  private start: { id: number; x: number; y: number; time: number; target: string | null } | null = null
  private cancelled = false
  begin(id: number, x: number, y: number, time: number, target: string | null) {
    if (this.start) { this.cancel(); return }
    this.start = { id, x, y, time, target }; this.cancelled = false
  }
  move(id: number, x: number, y: number) {
    if (this.start && (id !== this.start.id || Math.hypot(x - this.start.x, y - this.start.y) > 6)) this.cancel()
  }
  cancel() { this.cancelled = true }
  reset() { this.start = null; this.cancelled = false }
  end(id: number, x: number, y: number, time: number, target: string | null, inside: boolean) {
    this.move(id, x, y)
    const selected = this.start && !this.cancelled && inside && id === this.start.id && time - this.start.time <= 350 && target === this.start.target ? target : null
    this.reset()
    return selected
  }
}
export function nearestDetail(hits: readonly { distance: number; detail: string | null }[]) {
  return [...hits].sort((a, b) => a.distance - b.distance)[0]?.detail ?? null
}
