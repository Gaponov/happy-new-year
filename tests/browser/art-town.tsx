import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Box3, Mesh, MeshStandardMaterial, OrthographicCamera, PCFShadowMap, PointLight, Vector3 } from 'three'
import { ArtTown, SecretParts, artSecretBindings, artSecretPosition, artStreamSurfaceY, type SecretId } from '../../src/entities/winter-town'
import './art-study.css'

const labels:Record<SecretId,string>={'lamp-switch':'Фонарь и выключатель',woodpile:'Поленница, печь и дым','bakery-bell':'Пекарня и колокольчик',weathercock:'Флюгер и снег','tree-plug':'Ёлка и штекер',mitten:'Снеговик и варежка','frozen-bell':'Мостик и замёрзший колокольчик'}
const views=['Спереди','Справа','Сзади','Слева','Сверху','Вблизи']
type Settings={view:number;object:'town'|SecretId;active:boolean;festive:boolean;islands:boolean}
function Inspection({settings}:{settings:Settings}){
  const {camera,controls,size,scene,gl,invalidate}=useThree()
  useEffect(()=>{
    if(!controls)return
    const target=new Vector3(0,settings.object==='town' ? .9 : settings.object==='bakery-bell' ? 1.65 : settings.object==='tree-plug' ? 1.6 : 1.25,0),angle=[.5,Math.PI/2,Math.PI,-Math.PI/2,0,.4][settings.view]
    const r=settings.object==='town'?18:10
    camera.position.set(Math.sin(angle)*r,settings.view===4?24:r*.6,Math.cos(angle)*r)
    if(settings.view===4)camera.position.z=.001
    const c=controls as unknown as {target:Vector3;update:()=>void};c.target.copy(target)
    const width=settings.object==='town'?(settings.islands?22:17):(settings.object==='bakery-bell'?7:5.5)
    const close=settings.view===5?.73:1
    ;(camera as OrthographicCamera).zoom=Math.min(size.width/(width*close),size.height/((settings.object==='town'?13:5.2)*close))
    camera.updateProjectionMatrix();c.update();scene.updateMatrixWorld(true);invalidate()
    const report=()=>{
    scene.updateMatrixWorld(true)
    const found:{id:string;point:number[];expected:number[];distance:number}[]=[]
    scene.traverse(o=>{
      if(o.userData.secretId){
        const id=o.userData.secretId as SecretId,point=o.getWorldPosition(new Vector3())
        const expected=new Vector3(...artSecretPosition(id))
        found.push({id,point:point.toArray(),expected:expected.toArray(),distance:point.distanceTo(expected)})
      }
    })
    const lanterns:{emission:number;intensity:number}[]=[]
    let bridgeBulbs=0
    scene.traverse(o=>{
      if(o.name==='keeper-study-lantern'){
        const bulb=o.getObjectByName('lantern-bulb') as Mesh
        const light=o.getObjectByName('lantern-light') as PointLight
        lanterns.push({emission:(bulb.material as MeshStandardMaterial).emissiveIntensity,intensity:light.intensity})
      }
      if(o.name==='bridge-garland-bulb')bridgeBulbs++
    })
    const metal=scene.getObjectByName('art-frozen-bell')?.getObjectByName('bell-metal')
    const water=scene.getObjectByName('stream-surface')
    const waterY=water?new Box3().setFromObject(water).max.y:artStreamSurfaceY
    const bridgeBell=metal?{lowestY:new Box3().setFromObject(metal).min.y,waterY,clearance:new Box3().setFromObject(metal).min.y-waterY}:null
    const box=new Box3().setFromObject(scene)
    document.querySelector('#town-checks')!.textContent=JSON.stringify({settings,secretCount:found.length,unique:new Set(found.map(x=>x.id)).size,
      lanterns,bridgeBulbs,bridgeBell,bindingsMatch:settings.object==='town'&&found.length===artSecretBindings.length&&found.every(x=>x.distance<1e-8),found,
      bounds:{min:box.min.toArray(),max:box.max.toArray()},render:{...gl.info.render,...gl.info.memory}},null,2)
    }
    let next=0;const frame=requestAnimationFrame(()=>{next=requestAnimationFrame(report)})
    return ()=>{cancelAnimationFrame(frame);cancelAnimationFrame(next)}
  },[settings,camera,controls,size,scene,gl,invalidate])
  return null
}
function Page(){
  const [settings,set]=useState<Settings>({view:0,object:'town',active:false,festive:false,islands:false})
  return <main className="study">
    <div className="study-header"><a href="./art-study.html">Домик смотрителя · принятый образец</a><span>05 / секция 2</span></div>
    <section className="study-main"><div className="study-stage">
      <div className="study-caption"><p>СОБСТВЕННЫЕ МОДЕЛИ</p><h1>{settings.object==='town'?'Зимний город':labels[settings.object]}</h1><span>{settings.active?'Подготовленное активное состояние':'Исходное состояние'}</span></div>
      <Canvas shadows={{type:PCFShadowMap}} orthographic frameloop="demand" dpr={[1,2]} camera={{position:[11,10,16],near:.1,far:100,zoom:70}}>
        <ambientLight intensity={.6} color="#a8c1ed"/>
        <directionalLight position={[-5,10,7]} intensity={2.7} color="#ccddff" castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-normalBias={.04}/>
        <directionalLight position={[5,5,-6]} intensity={1.6} color="#9fb3e4"/>
        {settings.festive&&<directionalLight position={[3,6,9]} intensity={1.4} color="#ffd5a1"/>}
        {settings.object==='town'?<ArtTown activeSecret={settings.active?'all':null} festive={settings.festive && settings.active} islands={settings.islands}/>:<SecretParts id={settings.object} active={settings.active}/>}
        <OrbitControls makeDefault enablePan={false} minPolarAngle={0} maxPolarAngle={Math.PI*.46}/>
        <Inspection settings={settings}/>
      </Canvas>
      <div className="study-views">{views.map((v,i)=><button key={v} aria-pressed={settings.view===i} onClick={()=>set(s=>({...s,view:i}))}>{v}</button>)}</div>
    </div><aside className="study-aside">
      <p className="eyebrow">КОМПЛЕКТ МОДЕЛЕЙ</p><h2>Город со всех сторон</h2>
      <figure><img src="../../planning/references/mysterious-winter-island-concept.png" alt="Согласованный референс зимнего острова"/><figcaption>Сохранены настроение, семь секретов и замысел исследования</figcaption></figure>
      <label className="study-note" htmlFor="object">Посмотреть объект</label>
      <select id="object" aria-label="Посмотреть объект" value={settings.object} onChange={e=>set(s=>({...s,object:e.target.value as Settings['object'],view:0}))} style={{width:'100%',padding:10,margin:'12px 0',background:'#19283e',color:'#dce7f3',border:'1px solid #53617b',borderRadius:5}}>
        <option value="town">Весь город</option>{Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
      <div className="study-switches"><button aria-pressed={!settings.active} onClick={()=>set(s=>({...s,active:false}))}>Исходное</button><button aria-pressed={settings.active} onClick={()=>set(s=>({...s,active:true}))}>Оживлённое</button></div>
      <div className="study-switches"><button aria-pressed={settings.festive} onClick={()=>set(s=>({...s,festive:!s.festive}))}>Праздничный свет</button><button aria-pressed={settings.islands} onClick={()=>set(s=>({...s,islands:!s.islands}))}>Островки</button></div>
      <p className="study-note">Потяните сцену для вращения, колесо — для приближения. Для осмотра деталей выберите объект.</p>
      <p className="study-note">Здесь проверяются модели и их конечные состояния. Игровые реакции подключаются отдельно.</p>
      <details><summary>Проверка привязок</summary><pre id="town-checks"/></details>
    </aside></section>
    <footer>Секция 2 · собственная объёмная диорама · просмотр моделей без изменения игрового прогресса</footer>
  </main>
}
const root=createRoot(document.getElementById('root')!);root.render(<StrictMode><Page/></StrictMode>)
if(import.meta.hot)import.meta.hot.dispose(()=>root.unmount())
