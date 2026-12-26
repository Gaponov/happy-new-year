import { createRoot } from 'react-dom/client'
import { _roots, addAfterEffect } from '@react-three/fiber'
import type { ComponentRef } from 'react'
import type { OrbitControls } from '@react-three/drei'
import { OrthographicCamera, Vector2, Vector3 } from 'three'
import { greetingKey } from '../../src/shared/lib/storage'
import { GreetingPage } from '../../src/pages/greeting'
import { WinterTown } from '../../src/entities/winter-town'
const App=()=> <GreetingPage scene={{town:WinterTown,framing:{width:15,height:12,target:[0,.65,0]},finaleView:null}}/>
import { secrets } from '../../src/entities/winter-town'
import { pickDetail } from '../../src/features/explore-island/model/picking'
import '../../src/app/styles/index.css'

// Только тестовая страница: инструменты проверки не входят в обычную сборку.
const panel = document.createElement('section')
panel.style.cssText = 'position:fixed;z-index:10;bottom:8px;left:8px;width:460px;max-height:42vh;overflow:auto;background:#fff;color:#152435;padding:12px;font:12px/1.5 monospace;border:1px solid #678'
panel.innerHTML = '<button id="before">Перед сценой</button> <button id="run">Запустить проверки</button><output id="focus">Фокус: —</output><pre id="results">Готовность…</pre><img id="snapshot" alt="Снимок пикселей WebGL" style="width:220px;background:#10213a" />'
document.body.prepend(panel)
const after = document.createElement('button')
after.textContent = 'После сцены'; after.id = 'after'; after.style.cssText = 'position:fixed;bottom:8px;right:8px;z-index:10'
document.body.append(after)
const appRoot = createRoot(document.getElementById('root')!)
appRoot.render(<App />)
const showFocus = () => {
  document.getElementById('focus')!.textContent = ` Фокус: ${(document.activeElement as HTMLElement)?.getAttribute('aria-label') || (document.activeElement as HTMLElement)?.id || document.activeElement?.tagName}; страница ${document.hasFocus() ? 'активна' : 'вне фокуса'}`
}
document.addEventListener('focusin', showFocus)
document.addEventListener('focusout', () => setTimeout(showFocus, 0))
window.addEventListener('blur', () => setTimeout(showFocus, 0))

const results = document.getElementById('results')!
const renderResults = (text: string) => results.replaceChildren(...text.split('\n').map(line => Object.assign(document.createElement('div'), {textContent:line})))
const report: string[] = []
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

const assert = (condition: unknown, message: string) => { if (!condition) throw new Error(message) }
const errors: string[] = []
window.addEventListener('error', event => errors.push(event.message))
window.addEventListener('unhandledrejection', event => errors.push(String(event.reason)))

async function run() {
  await delay(1)
  report.length = 0
  errors.length = 0
  const canvas = document.querySelector('canvas')!
  const region = document.querySelector<HTMLDivElement>('.scene')!
  const state = _roots.get(canvas)!.store.getState()
  const control = state.controls as ComponentRef<typeof OrbitControls>
  const camera = state.camera as OrthographicCamera
  const base = Math.min(state.size.width / 15, state.size.height / 12)
  const key = (type: string, value: string, target: EventTarget = region) => target.dispatchEvent(new KeyboardEvent(type, { key: value, bubbles: true, cancelable: true }))
  const pointer = (type: string, x: number, y: number, id = 21, touch = false, target: EventTarget = canvas) => target.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: touch ? 'touch' : 'mouse', isPrimary: id === 21, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }))
  // Синтетические pointerId не имеют нативного захвата. Не эмулируем его средствами ОС.
  const captureElement = control.domElement!
  const release = captureElement.releasePointerCapture.bind(captureElement)
  captureElement.releasePointerCapture = id => { if (captureElement.hasPointerCapture(id)) release(id) }
  const pose = (azimuth = 0.644, polar = 1.115, zoom = 1) => {
    control.enableDamping = false
    control.setAzimuthalAngle(azimuth); control.setPolarAngle(polar)
    camera.zoom = base * zoom; camera.updateProjectionMatrix(); control.update()
    control.enableDamping = true; state.invalidate()
  }
  const tap = async (x: number, y: number) => { pointer('pointerdown', x, y); pointer('pointerup', x, y); await delay() }
  const output = () => document.querySelector('.selection')!.textContent
  const selectedNode = () => document.querySelector('.selection')
  const project = (position: readonly number[]) => {
    camera.updateMatrixWorld(true)
    const projected = new Vector3(...position as [number, number, number]).project(camera)
    const rect = canvas.getBoundingClientRect()
    return { point: new Vector2(projected.x, projected.y), x: rect.left + (projected.x + 1) / 2 * rect.width, y: rect.top + (1 - projected.y) / 2 * rect.height }
  }
  const step = async (name: string, fn: () => void | Promise<void>) => {
    try { await delay(1); await fn(); report.push(`PASS ${name}`) }
    catch (error) { report.push(`FAIL ${name}: ${String(error)}`) }
    renderResults(report.join('\n'))
  }
  results.textContent = `Браузер: ${navigator.userAgent}\nВыполняется…`
  await step('WebGL: реальный кадр содержит пиксели сцены', () => {
    assert(!state.gl.getContext().isContextLost(), 'WebGL-контекст потерян')
    pose(); state.gl.render(state.scene, camera)
    const data = canvas.toDataURL('image/png')
    const context = state.gl.getContext()
    const pixels = new Uint8Array(4 * context.drawingBufferWidth * context.drawingBufferHeight)
    context.readPixels(0, 0, context.drawingBufferWidth, context.drawingBufferHeight, context.RGBA, context.UNSIGNED_BYTE, pixels)
    assert(pixels.some((value, index) => index % 4 === 3 && value > 0), 'Нет непрозрачных пикселей')
    document.querySelector<HTMLImageElement>('#snapshot')!.src = data
  })
  await step('Клавиатура: вращение, наклон, масштаб и общие пределы', async () => {
    pose(); region.focus(); const initial = camera.position.clone(); const zoom = camera.zoom
    key('keydown','ArrowRight'); key('keydown','ArrowDown'); key('keydown','='); await delay(250)
    key('keyup','ArrowRight',window); key('keyup','ArrowDown',window); key('keyup','=',window)
    assert(camera.position.distanceTo(initial) > 0.1 && camera.zoom > zoom, `Клавиши не изменяют камеру: frame=${state.gl.info.render.frame}, active=${state.internal.active}, frames=${state.internal.frames}, visibility=${document.visibilityState}, focus=${document.activeElement === region}, distance=${camera.position.distanceTo(initial)}, zoom=${camera.zoom}/${zoom}`)
    pose(0, 0, 1); assert(control.getPolarAngle() >= 35 * Math.PI / 180 - 1e-5, 'Верхний предел')
    pose(0, Math.PI, 1); assert(control.getPolarAngle() <= 75 * Math.PI / 180 + 1e-5, 'Нижний предел')
    pose(0, 1, 1.6); key('keydown','='); await delay(120); key('keyup','=',window); assert(camera.zoom <= base * 1.6 + 1e-5, 'Предел масштаба')
  })
  await step('Фокус: blur очищает удержание; вне сцены клавиши свободны', async () => {
    pose(); region.focus(); key('keydown','ArrowRight'); await delay(100); after.focus(); await delay()
    const p = camera.position.clone(); await delay(160)
    assert(camera.position.distanceTo(p) < 1e-5, 'Удержание осталось после blur')
    const event = new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true,cancelable:true})
    after.dispatchEvent(event); await delay()
    assert(!event.defaultPrevented && camera.position.distanceTo(p) < 1e-5, 'Перехват вне сцены')
    region.focus(); const tab = new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}); region.dispatchEvent(tab)
    assert(!tab.defaultPrevented, 'Tab заблокирован')
  })
  await step('Потеря окна и visibilitychange сбрасывают удержание', async () => {
    region.focus(); key('keydown','ArrowRight'); await delay(100); window.dispatchEvent(new Event('blur')); await delay()
    const p = camera.position.clone(); await delay(150); assert(camera.position.distanceTo(p) < 1e-5,'Окно: движение не сброшено')
    key('keydown','ArrowLeft'); await delay(100); document.dispatchEvent(new Event('visibilitychange')); await delay()
    const q = camera.position.clone(); await delay(150); assert(camera.position.distanceTo(q) < 1e-5,'Вкладка: движение не сброшено')
  })
  await step('Измерения кадров: покой, вращение и активация', async () => {
    const measure=async(label:string, action:()=>void)=>{
      const times:number[]=[]
      const remove=addAfterEffect(()=>times.push(performance.now()))
      action(); await delay(700); remove()
      const gaps=times.slice(1).map((value,index)=>value-times[index]).sort((a,b)=>a-b)
      report.push(`  ${label}: кадров ${times.length}; median ${gaps.length?gaps[Math.floor(gaps.length/2)].toFixed(2):'—'} ms; p95 ${gaps.length?gaps[Math.floor(gaps.length*0.95)].toFixed(2):'—'} ms`)
    }
    pose(); await delay(500)
    await measure('покой',()=>{})
    region.focus(); await measure('вращение',()=>key('keydown','ArrowRight')); key('keyup','ArrowRight',window)
    pose(); const p=project(secrets[0].position)
    await measure('активация',()=>{pointer('pointerdown',p.x,p.y);pointer('pointerup',p.x,p.y)})
    report.push(`  viewport ${innerWidth}×${innerHeight}, DPR ${devicePixelRatio}; Canvas ${state.size.width}×${state.size.height}, render DPR ${state.viewport.dpr}`)
  })
  await step('Resize: ракурс и выбор соответствуют новым координатам',async()=>{
    const old=region.style.width; pose(); const azimuth=control.getAzimuthalAngle()
    region.style.width='500px'; window.dispatchEvent(new Event('resize')); await delay(150)
    assert(Math.abs(control.getAzimuthalAngle()-azimuth)<0.001,'Изменился ракурс')
    const point=project(secrets[0].position)
    assert(pickDetail(state.raycaster,point.point,camera,state.scene)==='lamp-switch','Неверные координаты после resize')
    region.style.width=old; window.dispatchEvent(new Event('resize')); await delay(150)
  })
  await step('Все семь деталей: открытые и перекрытые ракурсы, повторные клики', async () => {
    for (const detail of secrets) {
      let found: ReturnType<typeof project> | undefined
      let blocked = false
      for (const polar of [1.25, 0.8, 1.05]) {
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
          pose(angle,polar)
          const point = project(detail.position)
          const hit = pickDetail(state.raycaster,point.point,camera,state.scene)
          if (hit === detail.id && !found) found = {...point, point: new Vector2(angle,polar)}
          if (hit !== detail.id) blocked = true
        }
      }
      assert(found, `Нет открытого ракурса: ${detail.id}`)
      pose(found!.point.x,found!.point.y)
      const p = project(detail.position)
      await tap(p.x,p.y); assert(output()?.includes(detail.name),`Нет выбора: ${detail.id}`)
      const node = selectedNode(); await tap(p.x,p.y)
      assert(selectedNode() === node && output()?.includes(detail.name),`Повтор изменил сообщение: ${detail.id}`)
      report.push(`  ${detail.id}: открыт; перекрытый ракурс ${blocked ? 'найден' : 'нет'}`)
    }
  })
  await step('Постоянный результат: семь находок, сброс и новая находка', async () => {
    assert(document.querySelector('.progress p')?.textContent === '7 из 7', 'Неверный прогресс')
    const click=(label:string)=>[...document.querySelectorAll('button')].find(b=>b.textContent===label)!.click()
    click('Пропустить');await delay();const confirm=window.confirm;window.confirm=()=>true;try{click('Начать заново')}finally{window.confirm=confirm}await delay();pose();const p=project(secrets[0].position);await tap(p.x,p.y)
    const town=state.scene.getObjectByName('awakening-lights')!
    assert(town.userData.awakened === true, 'Фонари потеряли состояние')
  })
  const lampPoint = () => { pose(); return project(secrets[0].position) }
  await step('Drag от детали и к детали, отпускание вне сцены', async () => {
    const p = lampPoint(); const node = selectedNode()
    pointer('pointerdown',p.x,p.y); pointer('pointermove',p.x+50,p.y); pointer('pointermove',p.x,p.y); pointer('pointerup',p.x,p.y); await delay()
    assert(selectedNode() === node,'Drag от детали выбрал цель')
    pose(); pointer('pointerdown',p.x-60,p.y); pointer('pointermove',p.x,p.y); pointer('pointerup',p.x,p.y); await delay()
    assert(selectedNode() === node,'Drag к детали выбрал цель')
    pose(); pointer('pointerdown',p.x,p.y); pointer('pointerup',0,0,21,false,document); await delay()
    assert(selectedNode() === node,'Отпускание вне сцены выбрало цель')
  })
  await step('Pointercancel и следующее обычное нажатие', async () => {
    const p = lampPoint(); const node = selectedNode()
    pointer('pointerdown',p.x,p.y); pointer('pointercancel',p.x,p.y); pointer('pointerup',p.x,p.y); await delay()
    assert(selectedNode() === node,'Отменённый жест выбрал цель')
    await tap(p.x,p.y); assert(output()?.includes(secrets[0].name),'После отмены клик не работает')
  })
  await step('Pinch: масштаб меняется, выбора нет, следующий клик работает', async () => {
    pose(); const rect = canvas.getBoundingClientRect(); const x = rect.left+rect.width/2; const y=rect.top+rect.height/2
    const node=selectedNode(); const zoom=camera.zoom
    pointer('pointerdown',x-40,y,21,true); pointer('pointerdown',x+40,y,22,true)
    pointer('pointermove',x-70,y,21,true); pointer('pointermove',x+70,y,22,true)
    pointer('pointerup',x-70,y,21,true); pointer('pointerup',x+70,y,22,true); await delay()
    assert(Math.abs(camera.zoom-zoom)>0.1,'Pinch не изменил масштаб')
    assert(selectedNode()===node,'Pinch выбрал деталь')
    const p=lampPoint(); await tap(p.x,p.y); assert(output()?.includes(secrets[0].name),'Клик после pinch не работает')
  })
  await step('Клавиша во время pointer-жеста запрещает выбор', async () => {
    const p=lampPoint(); const node=selectedNode()
    pointer('pointerdown',p.x,p.y); key('keydown','ArrowRight'); key('keyup','ArrowRight',window); pointer('pointerup',p.x,p.y); await delay()
    assert(selectedNode()===node,'Совмещённый ввод выбрал деталь')
    pose(); await tap(p.x,p.y); assert(selectedNode()===node&&output()?.includes(secrets[0].name),'Повтор изменил сообщение')
  })
  await delay(1900)
  await step('Demand: неподвижная сцена прекращает кадры', async () => {
    pose(); region.blur(); await delay(300)
    const frame=state.gl.info.render.frame; await delay(200)
    assert(state.gl.info.render.frame===frame,'Неподвижная сцена продолжает кадры')
  })
  await step('Базовый путь: локальное аудио доступно и декодируется', async () => {
    const response=await fetch(`${import.meta.env.BASE_URL}audio/lamp-switch.wav`)
    assert(response.ok,'Аудио не загружается')
    const context=new AudioContext()
    try { const buffer=await context.decodeAudioData(await response.arrayBuffer()); assert(buffer.duration>0 && buffer.duration<2,'Неверная длительность') }
    finally { await context.close() }
  })
  await persistenceChecks(step)
  captureElement.releasePointerCapture = release
  pose(); state.gl.render(state.scene,camera)
  document.querySelector<HTMLImageElement>('#snapshot')!.src=canvas.toDataURL('image/png')
  renderResults(`Браузер: ${navigator.userAgent}\n${report.join('\n')}\nОшибки: ${errors.length ? errors.join('; ') : 'нет'}\nИТОГ: ${report.filter(line=>line.startsWith('PASS')).length}/${report.filter(line=>/^(PASS|FAIL)/.test(line)).length}; FAIL ${report.filter(line=>line.startsWith('FAIL')).length}`)
}
const ready=setInterval(()=>{
  if(document.querySelector('canvas') && _roots.get(document.querySelector('canvas')!)?.store.getState().controls) {
    clearInterval(ready); results.textContent='Готово. Для проверки Tab: фокус на «Запустить проверки», затем Tab — сцена, затем Tab — «После сцены».'
  }
},100)
document.getElementById('run')!.addEventListener('click',()=>void isolatedRun())
async function isolatedRun() {
  const button=document.getElementById('run') as HTMLButtonElement
  button.disabled=true
  const previous=localStorage.getItem(greetingKey)
  try {
    localStorage.removeItem(greetingKey)
    appRoot.render(<App key={Date.now()} />)
    await delay(500)
    await run()
  } catch(error) { results.textContent+=`\nОшибка стенда: ${String(error)}` }
  finally {
    if(previous===null) localStorage.removeItem(greetingKey); else localStorage.setItem(greetingKey,previous)
    button.disabled=false
  }
}

async function persistenceChecks(step: (name:string, fn:()=>void|Promise<void>)=>Promise<void>) {
  const frame=document.createElement('iframe')
  frame.style.cssText='position:fixed;left:0;top:0;width:900px;height:680px;z-index:20;background:#071326'
  document.body.append(frame)
  type FixtureWindow = Window & { fixturePick: (x:number,y:number)=>string | null; fixtureState: () => ReturnType<NonNullable<ReturnType<typeof _roots.get>>['store']['getState']> | undefined }
  let child: FixtureWindow
  const load=async (query='')=>{
    await new Promise<void>(resolve=>{ frame.onload=()=>resolve(); frame.src=`./fixture.html?${query}&t=${Date.now()}` })
    child=frame.contentWindow as FixtureWindow
    for(let i=0;i<100;i++){ if(child.fixtureState?.()?.controls) { const control=child.fixtureState()!.controls as ComponentRef<typeof OrbitControls>; const el=control.domElement!; const release=el.releasePointerCapture.bind(el); el.releasePointerCapture=id=>{if(el.hasPointerCapture(id)) release(id)}; return; } await delay(50) }
    throw Error('Fixture не готов')
  }
  const progress=()=>child.document.querySelector('.progress p')?.textContent
  const town=()=>child.fixtureState()!.scene.getObjectByName('awakening-lights')!
  const lampTap=()=>{
    const state=child.fixtureState()!; const camera=state.camera; const canvas=state.gl.domElement
    camera.updateMatrixWorld(true)
    const pos=new Vector3(...secrets[0].position).project(camera); const rect=canvas.getBoundingClientRect()
    for(const type of ['pointerdown','pointerup']) canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:51,clientX:rect.left+(pos.x+1)*rect.width/2,clientY:rect.top+(1-pos.y)*rect.height/2}))
  }
  try {
    await step('Новый выключатель: drag, перекрытие и отмена не дают прогресс',async()=>{
      localStorage.removeItem(greetingKey); await load()
      const state=child.fixtureState()!; const canvas=state.gl.domElement
      const pos=new Vector3(...secrets[0].position).project(state.camera); const rect=canvas.getBoundingClientRect()
      const x=rect.left+(pos.x+1)*rect.width/2,y=rect.top+(1-pos.y)*rect.height/2
      const pointer=(type:string,dx=0)=>canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:51,clientX:x+dx,clientY:y}))
      pointer('pointerdown');pointer('pointermove',60);pointer('pointermove');pointer('pointerup');await delay()
      assert(progress()==='0 из 7','Drag активировал секрет')
      pointer('pointerdown');pointer('pointercancel');pointer('pointerup');await delay()
      assert(progress()==='0 из 7','Отмена активировала секрет')
      const control=state.controls as ComponentRef<typeof OrbitControls>
      let blocked=false
      for(let a=0;a<Math.PI*2;a+=Math.PI/8){
        control.enableDamping=false;control.setAzimuthalAngle(a);control.update();state.camera.updateMatrixWorld(true)
        const p=new Vector3(...secrets[0].position).project(state.camera)
        if(child.fixturePick(p.x,p.y)!=='lamp-switch'){
          lampTap(); await delay(); assert(progress()==='0 из 7','Нажатие сквозь геометрию');blocked=true;break
        }
      }
      assert(blocked,'Не найден закрытый ракурс')
    })
    await step('Перезагрузка: до находки, посреди реакции, после результата',async()=>{
      localStorage.removeItem(greetingKey); await load(); assert(progress()==='0 из 7','Не исходная сцена')
      await load(); assert(progress()==='0 из 7','Перезагрузка создала находку')
      lampTap(); await delay(50); assert(progress()==='1 из 7','Находка не засчитана')
      assert(JSON.parse(localStorage.getItem(greetingKey)!).foundSecrets.length===1,'Нет немедленного сохранения')
      await load(); assert(progress()==='1 из 7','Потеря находки')
      assert(town().userData.reactionComplete===true,'Восстановление повторило анимацию')
      assert(!child.document.querySelector('#camera-help')?.textContent?.includes('есть выключатель'),'Старая подсказка')
      await delay(1800); await load(); assert(progress()==='1 из 7','Поздняя перезагрузка потеряла прогресс')
    })
    await step('Реакция: повтор, управление, hidden/visible и остановка кадров',async()=>{
      localStorage.removeItem(greetingKey); await load(); const state=child.fixtureState()!
      lampTap(); await delay(100)
      assert(town().userData.awakened===true && town().userData.reactionComplete===false,'Нет начала анимации')
      lampTap(); assert(progress()==='1 из 7','Повтор увеличил прогресс')
      const area=child.document.querySelector<HTMLElement>('.scene')!; area.focus()
      const p=state.camera.position.clone()
      area.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})); await delay(180)
      child.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}))
      assert(state.camera.position.distanceTo(p)>0.01,'Камера заблокирована')
      child.document.dispatchEvent(new Event('visibilitychange')); await delay(1900)
      child.document.dispatchEvent(new Event('visibilitychange')); await delay(150)
      assert(town().userData.reactionComplete===true,'Реакция не завершилась')
      const before=state.gl.info.render.frame; await delay(200)
      assert(state.gl.info.render.frame===before,'Продолжаются кадры после реакции')
    })
    await step('Уменьшение движения: короткая реакция',async()=>{
      localStorage.removeItem(greetingKey); await load('reduced=1'); lampTap(); await delay(350)
      assert(progress()==='1 из 7' && town().userData.reactionComplete===true,'Сокращённая реакция не завершилась')
    })
    await step('Повреждённая и будущая запись, фильтрация идентификаторов',async()=>{
      for(const value of ['{','{"version":99}']){
        localStorage.setItem(greetingKey,value); await load()
        assert(progress()==='0 из 7','Неверный fallback')
        assert(child.document.querySelector('.storage-status')?.textContent?.includes('не удалось'),'Нет сообщения')
        assert(localStorage.getItem(greetingKey)===value,'Запись затёрта при открытии')
      }
      localStorage.setItem(greetingKey,JSON.stringify({version:1,foundSecrets:['lamp-switch','lamp-switch','woodpile'],soundEnabled:false}))
      await load(); assert(progress()==='1 из 7','Нет фильтрации')
      assert(child.document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='false','Mute не восстановлен')
    })
    await step('Недоступное хранилище: находка и звук работают в сессии',async()=>{
      await load('denied=1'); lampTap(); await delay(100)
      assert(progress()==='1 из 7','Ошибка хранилища блокирует находку')
      const button=child.document.querySelector<HTMLButtonElement>('.sound-toggle')!
      button.focus(); assert(child.document.activeElement===button,'Кнопка не фокусируется'); button.click(); await delay()
      assert(button.getAttribute('aria-pressed')==='false','Кнопка не работает')
      assert(child.document.querySelector('.storage-status')?.textContent?.includes('не сохраниться'),'Нет предупреждения')
    })
    await step('Настройка звука переживает перезагрузку',async()=>{
      localStorage.removeItem(greetingKey); await load()
      child.document.querySelector<HTMLButtonElement>('.sound-toggle')!.click(); await load()
      assert(child.document.querySelector('.sound-toggle')?.getAttribute('aria-pressed')==='false','Выбор не сохранён')
    })
  } finally { frame.remove() }
}
