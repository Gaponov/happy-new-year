/** Снижаем только разрешение кадра при устойчивой нагрузке, а не качество
 * геометрии, теней или темп постановки. Idle/demand не считаем низким FPS. */
export function createRenderQuality() {
  let frames = 0, elapsed = 0, renderTime = 0
  const clear = () => { frames = 0; elapsed = 0; renderTime = 0 }
  return {
    sample({ active, dt, cpu, dpr }: { active: boolean; dt: number; cpu: number; dpr: number }) {
      if (!active || dt <= 0 || dt > 250 || dpr <= 1) { clear(); return null }
      frames++
      elapsed += dt
      renderTime += cpu
      if (elapsed < 650 || frames < 10) return null
      const slow = frames * 1000 / elapsed < 35 && renderTime / frames > 12
      clear()
      return slow ? Math.max(1, dpr - .5) : null
    },
  }
}
