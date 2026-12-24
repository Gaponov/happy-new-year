import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, DoubleSide } from 'three'
import type { CelebrationSource } from '../../model/celebration'
import { createAtmosphereClock } from '../../model/art-runtime'

const fogVertex='varying vec2 uvFog;void main(){uvFog=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}'
const fogFragment='varying vec2 uvFog;void main(){vec2 p=(uvFog-.5)*2.;float a=pow(max(0.,1.-dot(p,p)),2.)*.13;gl_FragColor=vec4(.42,.55,.75,a);}'
const passThrough=()=>{}
export function WinterAtmosphere({celebration}:{celebration?:CelebrationSource}){
  const {invalidate}=useThree()
  const points=useRef<Points>(null)
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const clock=useMemo(createAtmosphereClock,[]),timer=useRef<number|null>(null)
  const seeds=useMemo(()=>Array.from({length:110},(_,i)=>({x:Math.sin(i*12.98)*7,z:Math.sin(i*7.31+2)*7,y:(i*.731)%9})),[])
  const geometry=useMemo(()=>{
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(seeds.flatMap(p=>[p.x,p.y-1,p.z]),3));return g
  },[seeds])
  const stop=()=>{if(timer.current!==null){window.clearTimeout(timer.current);timer.current=null}clock.resetFrame()}
  useEffect(()=>{
    const query=window.matchMedia('(prefers-reduced-motion: reduce)')
    const motion=()=>{stop();setReduced(query.matches);invalidate()}
    const visibility=()=>{stop();if(!document.hidden)invalidate()}
    query.addEventListener('change',motion);document.addEventListener('visibilitychange',visibility)
    return ()=>{stop();query.removeEventListener('change',motion);document.removeEventListener('visibilitychange',visibility)}
  },[clock,invalidate])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  useFrame(()=>{
    const v=celebration?.current
    const paused=!!v?.active&&v.elapsed<2800&&!v.reduced
    if(document.hidden){stop();return}
    const time=clock.tick(performance.now(),reduced||paused)/1000
    if(points.current){
      points.current.visible=!reduced
      points.current.userData={pickThrough:true,elapsed:time,paused,reduced}
      const positions=geometry.getAttribute('position')
      seeds.forEach((p,i)=>positions.setXYZ(i,p.x+Math.sin(time*.15+i)*.15,((p.y-time*.3)%9+9)%9-1,p.z))
      positions.needsUpdate=true
    }
    if(!reduced&&!paused&&timer.current===null)timer.current=window.setTimeout(()=>{timer.current=null;invalidate()},40)
  })
  return <group name="winter-atmosphere" userData={{pickThrough:true}}>
    <points ref={points} geometry={geometry} raycast={passThrough} name="falling-snow" frustumCulled={false} visible={!reduced}>
      <pointsMaterial color="#dceaff" size={2.2} sizeAttenuation={false} transparent opacity={.65} depthWrite={false}/>
    </points>
    {[0,1,2].map(i=><mesh key={i} position={[(i-1)*1.3,-1.95-i*.15,.1+i*.7]} rotation={[-Math.PI/2,0,i*.7]} raycast={passThrough} name={`island-mist-${i}`}>
      <planeGeometry args={[15+i,13]}/><shaderMaterial vertexShader={fogVertex} fragmentShader={fogFragment} transparent depthWrite={false} side={DoubleSide}/>
    </mesh>)}
  </group>
}
