import { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, addAfterEffect, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useEffect } from 'react'
import { OrthographicCamera, PCFShadowMap } from 'three'
import { LivingArtTown, artFinaleView, artSecretPosition, secrets, type SecretId } from '../../src/entities/winter-town'
import { visualAt } from '../../src/features/play-finale/model/finale'
import { finaleCameraPose } from '../../src/features/play-finale/model/camera'
import '../../src/app/styles/index.css'
const target=artFinaleView.pose.target
function Camera({elapsed,sourceId}:{elapsed:number;sourceId:SecretId}){
 const {camera,size,invalidate}=useThree()
 useEffect(()=>{const pose=finaleCameraPose({position:[9,8,12],target:[0,.7,0],zoom:1},artFinaleView,1,size.width,size.height);camera.position.set(...pose.position);(camera as OrthographicCamera).zoom=pose.zoom*Math.min(size.width/artFinaleView.width,size.height/artFinaleView.height);camera.updateProjectionMatrix();invalidate()},[camera,size,elapsed,sourceId,invalidate])
 return <OrbitControls makeDefault target={target} enablePan={false} minPolarAngle={.62} maxPolarAngle={1.31}/>
}
function Capture({name}:{name:string}){
 const {gl,invalidate}=useThree()
 useEffect(()=>{
  const button=document.querySelector<HTMLButtonElement>('#capture-wave')!
  const capture=()=>{const off=addAfterEffect(()=>{off();const link=document.createElement('a');link.download=name+'.png';link.href=gl.domElement.toDataURL('image/png');link.click()});invalidate()}
  button.addEventListener('click',capture);return()=>button.removeEventListener('click',capture)
 },[gl,invalidate,name])
 return null
}
function App(){
 const [elapsed,setElapsed]=useState(12000),[angle,setAngle]=useState(0)
 const [sourceId,setSourceId]=useState<SecretId>('lamp-switch')
 const source=useMemo(()=>({current:visualAt(elapsed,false,artSecretPosition(sourceId))}),[elapsed,sourceId])
 return <main style={{height:'100vh',background:'#0a1528'}}>
  <header style={{position:'absolute',top:20,left:24,zIndex:10,fontSize:14,color:'#eee'}}><h1 style={{fontSize:24}}>Художественное превращение · {elapsed/1000} с</h1><p>Фиксированные этапы общей шкалы времени</p>
  <label>Источник <select value={sourceId} onChange={e=>setSourceId(e.target.value as SecretId)}>{secrets.map(secret=><option key={secret.id} value={secret.id}>{secret.name}</option>)}</select></label> <button id="capture-wave">Снимок</button><br/>
  {([['Пауза',1200],['Волна',4000],['Украшения',6600],['Звезда',8500],['Островки',9500],['Итог',12000]] as const).map(([label,t])=><button key={t} onClick={()=>setElapsed(t)}>{label}</button>)}<br/>
  {([['Спереди',0],['Справа',Math.PI/2],['Сзади',Math.PI],['Слева',-Math.PI/2]] as const).map(([label,a])=><button key={label} onClick={()=>setAngle(a)}>{label}</button>)}
  </header>
  <Canvas orthographic shadows={{type:PCFShadowMap}} camera={{position:[13,12,17],near:.1,far:100}} frameloop="demand" dpr={[1,2]}>
   <Camera elapsed={elapsed} sourceId={sourceId}/><Capture name={`wave-study-${sourceId}-${elapsed}-${Math.round(angle*100)}`}/><group rotation={[0,angle,0]}><LivingArtTown active={null} celebration={source} foundSecrets={secrets.map(secret=>secret.id)} previewAll={false}/></group>
  </Canvas>
 </main>
}
createRoot(document.getElementById('root')!).render(<App/> )
