import { Vector3, OrthographicCamera, type Mesh, type MeshStandardMaterial } from 'three'
import type { ComponentRef } from 'react'
import type { OrbitControls } from '@react-three/drei'
import type { _roots } from '@react-three/fiber'
import { greetingKey } from '../../src/shared/lib/storage'

type State = ReturnType<NonNullable<ReturnType<typeof _roots.get>>['store']['getState']>
type Fixture = Window & { fixtureState: () => State | undefined; fixtureMotion: (value: boolean) => void; fixturePick: (x: number, y: number) => string | null }
const results = document.querySelector('#results')!
// Финал ставит часы на паузу в скрытой вкладке; таймеры стенда учитывают то же время.
let activeTime = 0, clockStamp = performance.now(), clockVisible = !document.hidden
function visibleNow() {
  const now = performance.now()
  if (clockVisible) activeTime += now - clockStamp
  clockStamp = now
  return activeTime
}
document.addEventListener('visibilitychange', () => { visibleNow(); clockVisible = !document.hidden })
const delay = (ms = 100) => new Promise<void>(resolve => {
  const end = visibleNow() + ms
  const check = () => {
    if (document.hidden) { document.addEventListener('visibilitychange', check, { once: true }); return }
    const remaining = end - visibleNow()
    if (remaining <= 0) { resolve(); return }
    setTimeout(check, Math.min(remaining, 50))
  }
  check()
})
const renderResults = (text: string) => results.replaceChildren(...text.split('\n').map(line => Object.assign(document.createElement('div'), { textContent: line || ' ' })))
const assert = (value: unknown, message: string) => { if (!value) throw Error(message) }
const previous = () => localStorage.getItem(greetingKey)
const report: string[] = [], errors: string[] = []
let frame: HTMLIFrameElement, child: Fixture
const state = () => child.fixtureState()!
const control = () => state().controls as ComponentRef<typeof OrbitControls>
const mode = () => child.document.querySelector('.island-exploration')?.getAttribute('data-finale-mode')
const visuals = () => ({ ...state().scene.getObjectByName('town-celebration')!.userData })
function geometrySnapshot() {
  const values: unknown[] = []
  state().scene.getObjectByName('town-celebration')!.traverse(object => values.push({ position: object.position.toArray(), scale: object.scale.toArray(), rotation: object.rotation.toArray(), visible: object.visible }))
  return JSON.stringify(values)
}
const progress = () => child.document.querySelector('.progress p')?.textContent
const pose = () => ({ p: state().camera.position.clone(), z: (state().camera as OrthographicCamera).zoom })
const button = (text: string) => [...child.document.querySelectorAll('button')].find(el => el.textContent === text)!
const click = async (text: string) => { const el = button(text); assert(el, `Нет кнопки ${text}`); el.click(); await delay() }
const start = () => click('Показать прототип финала')
const skip = () => click('Пропустить')
const reset = () => click('Вернуться к исследованию')
async function until(fn: () => boolean, timeout = 15_000) {
  const start = visibleNow()
  while (!fn()) { if (visibleNow() - start > timeout) throw Error('Таймаут ожидания'); await delay(30) }
}
async function waitVisible(doc: Document) {
  if (!doc.hidden) return
  renderResults('Ожидается активная видимая вкладка браузера. Прогон приостановлен.')
  await new Promise<void>(resolve => {
    const visible = () => {
      if (doc.hidden) return
      doc.removeEventListener('visibilitychange', visible); resolve()
    }
    doc.addEventListener('visibilitychange', visible)
    visible()
  })
}
async function load(query = '') {
  await new Promise<void>(resolve => { frame.onload = () => resolve(); frame.src = `./fixture.html?${query}&t=${Date.now()}` })
  child = frame.contentWindow as Fixture
  child.addEventListener('error', event => errors.push(event.message))
  child.addEventListener('unhandledrejection', event => errors.push(String(event.reason)))
  await waitVisible(child.document)
  await until(() => !!child.fixtureState?.()?.controls && child.fixtureState()!.gl.info.render.frame > 0)
  const el = control().domElement!, release = el.releasePointerCapture.bind(el)
  el.releasePointerCapture = id => { if (el.hasPointerCapture(id)) release(id) }
  await delay()
}
function setPose(a: number, p = 1.1, zoom = 1) {
  const c = control(), camera = state().camera as OrthographicCamera
  c.enableDamping = false; c.setAzimuthalAngle(a); c.setPolarAngle(p)
  camera.zoom = Math.min(state().size.width / 15, state().size.height / 12) * zoom
  camera.updateProjectionMatrix(); c.update(); c.enableDamping = true; state().invalidate()
}
function lampTap(type?: string) {
  const s = state(); s.camera.updateMatrixWorld(true)
  const p = new Vector3(-0.75, 0.8, 2.8).project(s.camera), canvas = s.gl.domElement, rect = canvas.getBoundingClientRect()
  for (const event of type ? [type] : ['pointerdown', 'pointerup']) canvas.dispatchEvent(new PointerEvent(event, { bubbles: true, button: 0, pointerId: 31, clientX: rect.left + (p.x + 1) * rect.width / 2, clientY: rect.top + (1 - p.y) * rect.height / 2 }))
}
function resourceInfo() { const s = state(); return { calls: s.gl.info.render.calls, triangles: s.gl.info.render.triangles, ...s.gl.info.memory } }
async function sample(label: string, ms = 750) {
  const diffs: number[] = [], initial = state().gl.info.render.frame
  let active = true, last: number | null = null
  const clear = () => { last = null }
  document.addEventListener('visibilitychange', clear)
  const tick = (time: number) => {
    if (!active) return
    if (!document.hidden) { if (last !== null) diffs.push(time - last); last = time }
    child.requestAnimationFrame(tick)
  }
  child.requestAnimationFrame(tick); await delay(ms); active = false
  document.removeEventListener('visibilitychange', clear)
  diffs.sort((a, b) => a - b)
  return { label, rafMedian: diffs[Math.floor(diffs.length / 2)], rafP95: diffs[Math.floor(diffs.length * 0.95)], renderedFrames: state().gl.info.render.frame - initial, ...resourceInfo() }
}
async function run() {
  const saved = previous(), metrics: unknown[] = []
  let normalGeometry = ''
  report.length = 0; errors.length = 0
  const step = async (name: string, fn: () => Promise<void>) => {
    try { await waitVisible(document); await fn(); report.push(`PASS ${name}`) } catch (error) { report.push(`FAIL ${name}: ${String(error)}`) }
    renderResults(report.join('\n'))
  }
  frame = document.createElement('iframe'); frame.style.cssText = 'position:fixed;inset:0;width:1280px;height:850px;z-index:20;border:0;background:#071326'; document.body.append(frame)
  try {
    await step('Запуск при 0/7 и 1/7, пропуск, возврат: сохранение и фонари', async () => {
      for (const found of [false, true]) {
        localStorage.setItem(greetingKey, JSON.stringify({ version: 1, foundSecrets: found ? ['lamp-switch'] : [], soundEnabled: false }))
        await load(); const saved = previous(), initial = pose(); await start()
        assert(mode() === 'playing', 'Нет постановки'); await skip()
        assert(mode() === 'festive' && control().enabled, 'Нет праздничного исследования')
        const v = visuals(); for (const key of ['wave', 'decorations', 'star', 'islands']) assert(v[key] === 1, `Неполный ${key}`)
        assert(child.document.querySelector('.finale-greeting')?.textContent?.includes('С Новым годом, Frontend Universe!'), 'Нет поздравления')
        assert(previous() === saved && progress() === `${Number(found)} из 7`, 'Демонстрация изменила прогресс')
        await reset(); assert(mode() === 'exploring' && pose().p.distanceTo(initial.p) < 1e-5 && Math.abs(pose().z - initial.z) < 1e-5, 'Не восстановлена камера')
        assert(!state().scene.getObjectByName('town-celebration')!.visible, 'Украшения остались')
        const lights = state().scene.getObjectByName('awakening-lights')!
        const sign = state().scene.getObjectByName('keeper-sign') as Mesh
        assert(lights.userData.awakened === found && (sign.material as MeshStandardMaterial).emissiveIntensity === (found ? 0.9 : 0), 'Неверные фонари после возврата')
      }
    })
    await step('Захват камеры: клавиши, начатый жест, повторный запуск и новый ввод', async () => {
      localStorage.removeItem(greetingKey); await load()
      const area = child.document.querySelector<HTMLElement>('.scene')!; area.focus()
      area.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); lampTap('pointerdown'); await start()
      assert(!control().enabled, 'OrbitControls не заблокирован')
      area.focus(); area.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); lampTap()
      assert(progress() === '0 из 7', 'Выбор во время постановки')
      await skip(); const p = pose(); await delay(200); assert(pose().p.distanceTo(p.p) < 1e-5, 'Старая клавиша/инерция')
      lampTap('pointermove'); await delay(); assert(pose().p.distanceTo(p.p) < 1e-5, 'Продолжился старый жест OrbitControls')
      lampTap('pointerup'); await delay(); assert(progress() === '0 из 7', 'Завершился старый жест')
      assert(child.document.activeElement === button('Вернуться к исследованию'), 'Фокус не на возврате')
      await reset(); assert(child.document.activeElement === button('Показать прототип финала'), 'Фокус не на запуске')
      area.focus(); area.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); await delay(200)
      child.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' })); assert(pose().p.distanceTo(p.p) > 0.01, 'Новый ввод не работает')
    })
    await step('Передний, обратный и близкий ракурсы; resize и восстановление', async () => {
      await load()
      for (const a of [0.64, -2.5, 3.1]) {
        setPose(a, 0.8, 1.55); await delay(); const initial = pose()
        await start(); assert(pose().p.distanceTo(initial.p) < 0.2, 'Скачок начала')
        frame.style.width = '1100px'; await delay(200); await skip()
        assert(pose().p.y > 0 && pose().p.length() > 15, 'Камера внутри мира')
        await reset(); assert(pose().p.distanceTo(initial.p) < 1e-5, 'Потерян ракурс')
        assert(Math.abs(pose().z - Math.min(state().size.width / 15, state().size.height / 12) * 1.55) < 0.02, 'Неверный относительный масштаб')
        frame.style.width = '1280px'; await delay(200)
      }
    })
    await step('Обратная сторона: камера приходит к цели до волны и удерживает ракурс', async () => {
      await load(); setPose(-2.5, 0.8, 1.55); await delay(); const initial = pose()
      await start(); await delay(3100)
      const target = pose()
      assert(target.p.distanceTo(new Vector3(11, 10, 14)) < 1e-4, 'Камера не достигла целевого вида до волны')
      assert(visuals().wave > 0 && visuals().decorations === 0, 'Неверный порядок камеры и эффектов')
      await delay(2400)
      assert(pose().p.distanceTo(target.p) < 1e-5 && Math.abs(pose().z - target.z) < 1e-5, 'Камера продолжает движение под украшениями')
      await skip(); await reset(); assert(pose().p.distanceTo(initial.p) < 1e-5, 'Не восстановлен обратный ракурс')
    })
    await step('Нормальная длительность, фазы, остановка кадров и измерения', async () => {
      await load(); metrics.push({ browser: child.navigator.userAgent, viewport: [child.innerWidth, child.innerHeight], canvas: state().size, dpr: child.devicePixelRatio })
      metrics.push(await sample('исходная сцена'))
      const started = visibleNow(); await start(); await delay(3400); assert(visuals().wave > 0, 'Нет волны')
      await delay(3000); assert(visuals().decorations > 0 && visuals().islands === 0, 'Нет украшения перед островками')
      await delay(2500); metrics.push(await sample('кульминация'))
      await until(() => mode() === 'festive'); const elapsed = visibleNow() - started
      assert(elapsed >= 11_800 && elapsed < 15_000, `Длительность ${elapsed}`)
      await delay(300); metrics.push(await sample('праздничная сцена'))
      normalGeometry = geometrySnapshot()
      const final = JSON.stringify(visuals()); await delay(200); assert(JSON.stringify(visuals()) === final, 'Откат после завершения')
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { setPose(a, 1.1, 0.62); await delay(); assert(state().scene.getObjectByName('finale-star')!.visible, 'Звезда пропала') }
      const decorations = state().scene.getObjectByName('town-celebration')!
      let extraSecret = false
      decorations.traverse(object => { if (object.userData.secretId) extraSecret = true })
      assert(!extraSecret, 'Украшения добавили игровые секреты')
      let switchVisible = false
      for (let a = -Math.PI; a < Math.PI; a += Math.PI / 12) {
        setPose(a, 1.1, 0.8); state().camera.updateMatrixWorld(true)
        const p = new Vector3(-0.75, 0.8, 2.8).project(state().camera)
        if (child.fixturePick(p.x, p.y) === 'lamp-switch') { switchVisible = true; break }
      }
      assert(switchVisible, 'Украшения полностью закрыли выключатель')
      await reset()
    })
    await step('Пропуск в разных фазах совпадает с обычным завершением', async () => {
      for (const ms of [200, 3600, 9000]) {
        await start(); await delay(ms); await skip(); assert(mode() === 'festive', 'Нет результата')
        assert(geometrySnapshot() === normalGeometry, 'Геометрия пропуска отличается от обычного результата')
        const expected = JSON.stringify(visuals()); await delay(200); assert(JSON.stringify(visuals()) === expected, 'Поздний кадр откатил результат'); await reset()
      }
    })
    await step('Скрытие приостанавливает часы, возврат продолжает; настройка движения на ходу', async () => {
      await load('motion=1'); await start(); await delay(500)
      const doc = child.document; Object.defineProperty(doc, 'hidden', { configurable: true, value: true }); doc.dispatchEvent(new Event('visibilitychange'))
      const before = visuals(); await delay(500); assert(JSON.stringify(visuals()) === JSON.stringify(before), 'Скрытая сцена меняется')
      Object.defineProperty(doc, 'hidden', { configurable: true, value: false }); doc.dispatchEvent(new Event('visibilitychange')); await delay(150)
      assert(visuals().wave === 0, 'Большой delta после возврата'); child.fixtureMotion(true); await delay(200)
      assert(mode() === 'festive' && visuals().islands === 1, 'Настройка не завершила постановку')
    })
    await step('Сокращённый вариант без пролёта камеры', async () => {
      await load('reduced=1'); await start(); const p = pose(); await delay(400)
      assert(mode() === 'festive' && pose().p.distanceTo(p.p) < 1e-5, 'Развёрнутое движение при reduced motion')
      assert(visuals().decorations === 1 && visuals().islands === 1, 'Неполный сокращённый результат')
      assert(geometrySnapshot() === normalGeometry, 'Сокращённая геометрия отличается от обычного результата')
    })
    await step('Перезагрузка во время/после финала, текущий звук и отказ хранилища', async () => {
      localStorage.setItem(greetingKey, JSON.stringify({ version: 1, foundSecrets: ['lamp-switch'], soundEnabled: false })); await load(); await start(); await load()
      assert(mode() === 'exploring' && progress() === '1 из 7', 'Восстановился прототип')
      await start(); await skip(); await click('Звук: выключен'); await reset()
      assert(button('Звук: включён')?.getAttribute('aria-pressed') === 'true', 'Возврат откатил звук')
      await start(); await skip(); await load(); assert(mode() === 'exploring' && progress() === '1 из 7', 'Праздничная сцена сохранилась')
      await load('denied=1'); await start(); await skip(); await reset()
      assert(child.document.querySelector('.storage-status')?.textContent?.includes('не сохраниться'), 'Пропало сообщение о хранилище')
    })
    await step('Повторные циклы не накапливают ресурсы; новое нажатие после возврата', async () => {
      localStorage.removeItem(greetingKey); await load(); await start(); await skip(); await reset(); const baseline = resourceInfo()
      for (let i = 0; i < 5; i++) { await start(); await skip(); await reset() }
      const after = resourceInfo(); assert(after.geometries === baseline.geometries && after.textures === baseline.textures, 'Ресурсы накапливаются')
      metrics.push({ label: 'после 6 циклов', baseline, after, timing: await sample('после возврата') })
      lampTap(); await delay(100); assert(progress() === '1 из 7', 'Выключатель не работает после возврата')
      await start(); await skip(); await reset(); assert(state().scene.getObjectByName('awakening-lights')!.userData.reactionComplete, 'Локальная реакция повторилась')
    })
  } finally {
    frame.remove(); if (saved === null) localStorage.removeItem(greetingKey); else localStorage.setItem(greetingKey, saved)
  }
  renderResults(`${navigator.userAgent}\n${report.join('\n')}\nОшибки: ${errors.length ? errors.join('; ') : 'нет'}\nИТОГ: ${report.filter(x => x.startsWith('PASS')).length}/${report.length}; FAIL ${report.filter(x => x.startsWith('FAIL')).length}\nМетрики:\n${JSON.stringify(metrics, null, 2)}`)
}
document.querySelector<HTMLButtonElement>('#run')!.onclick = async function () {
  const button = this as HTMLButtonElement; button.disabled = true
  try { await run() } catch (error) { renderResults(`${results.textContent}\nОшибка стенда: ${String(error)}`) }
  finally { button.disabled = false }
}
