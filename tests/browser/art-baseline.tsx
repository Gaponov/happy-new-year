import './fixture'
import { _roots } from '@react-three/fiber'
const bar = document.createElement('aside')
bar.style.cssText = 'position:fixed;bottom:0;left:8px;z-index:50;padding:8px;background:#081324;color:#dae6f4;font:11px monospace;max-width:95vw'
bar.innerHTML = '<button id="sample">Измерить 04</button> <button id="reverse">Обратный вид</button><pre id="metrics" style="max-height:160px;overflow:auto"></pre>'
document.body.append(bar)
const state = () => _roots.get(document.querySelector('canvas')!)!.store.getState()
document.querySelector<HTMLButtonElement>('#reverse')!.onclick = () => {
  const s = state(); s.camera.position.set(-9, 8, -12); (s.controls as unknown as { update: () => void } | null)?.update(); s.invalidate()
}
document.querySelector<HTMLButtonElement>('#sample')!.onclick = async function () {
  const button = this as HTMLButtonElement
  button.disabled = true
  const s = state(), samples: number[] = [], initial = s.gl.info.render.frame
  let last: number | null = null
  const begin = performance.now()
  await new Promise<void>(resolve => {
    const frame = (now: number) => {
      if (last !== null) samples.push(now - last)
      last = now
      if (now - begin < 1200) requestAnimationFrame(frame); else resolve()
    }; requestAnimationFrame(frame)
  })
  samples.sort((a, b) => a - b)
  document.querySelector('#metrics')!.textContent = JSON.stringify({
    browser: navigator.userAgent, viewport: [innerWidth, innerHeight], canvas: s.size, dpr: devicePixelRatio,
    hidden: document.hidden, mode: document.querySelector('.island-exploration')?.getAttribute('data-finale-mode'),
    calls: s.gl.info.render.calls, triangles: s.gl.info.render.triangles, ...s.gl.info.memory,
    renderedFrames: s.gl.info.render.frame - initial, rafSamples: samples.length,
    rafMedianMs: samples[Math.floor(samples.length / 2)], rafP95Ms: samples[Math.floor(samples.length * .95)],
  }, null, 2)
  button.disabled = false
}
