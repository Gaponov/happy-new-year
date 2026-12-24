import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, Group, Mesh, ShaderMaterial } from 'three'
import { artLayout, artPaths, artWorldAnchor, artSecretPosition, artIslandRadius } from '../../model/art-layout'
import type { CelebrationSource } from '../../model/celebration'
import type { Point } from '../../model/layout'
const vertex='varying vec2 v;varying vec3 worldP;void main(){v=uv;worldP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const pool='varying vec2 v;uniform float strength;void main(){float a=pow(max(0.,1.-length(v-.5)*2.),2.);gl_FragColor=vec4(1.,.68,.22,a*strength);}'
const curtain=`varying vec2 v;varying vec3 worldP;uniform float strength;void main(){float a=v.x*6.2831853;float c=.5+.09*sin(a*3.)+.04*sin(a*7.);float band=exp(-pow((v.y-c)*5.5,2.));float edge=smoothstep(0.,.2,v.y)*smoothstep(0.,.2,1.-v.y);vec3 color=mix(vec3(.25,.78,.62),vec3(.5,.36,.78),.5+.5*sin(a*2.));float rear=1.-smoothstep(-.3,.1,dot(normalize(worldP.xz-vec2(0.,-.5)),normalize(cameraPosition.xz-vec2(0.,-.5))));gl_FragColor=vec4(color,band*edge*rear*(.6+.4*pow(.5+.5*sin(a*24.+v.y*3.),2.))*strength);}`
function Pool({position,threshold,facade=false}:{position:Point;threshold:number;facade?:boolean}){
 const uniforms=useMemo(()=>({strength:{value:0}}),[])
 return <mesh position={position} rotation={facade?[0,0,0]:[-Math.PI/2,0,0]} userData={{waveThreshold:threshold}}>
  <planeGeometry args={facade?[1.5,1.25]:[.8,.8]}/><shaderMaterial vertexShader={vertex} fragmentShader={pool} uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending}/>
 </mesh>
}
export function ArtCelebration({source}:{source?:CelebrationSource}){
 const root=useRef<Group>(null)
 const uniforms=useMemo(()=>({strength:{value:0}}),[])
 const origin=artSecretPosition('lamp-switch')
 const pools=useMemo(()=>artPaths.flatMap((path,i)=>path.slice(1).flatMap((b,j)=>{
  const a=path[j],n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.4)
  return Array.from({length:n},(_,k)=>({position:[a[0]+(b[0]-a[0])*k/n,.235,a[2]+(b[2]-a[2])*k/n] as Point,threshold:Math.min(.8,(Math.hypot(a[0]-origin[0],a[2]-origin[2])+k/n*.3)/9+i*.035)}))})),[])
 useFrame(()=>{
  if(!root.current)return
  const v=source?.current;root.current.visible=!!v?.active
  root.current.userData={...(v??{}),pickThrough:true}
  if(!v?.active)return
  root.current.traverse(o=>{
   if(o.userData.waveThreshold!==undefined){const mat=(o as Mesh).material as ShaderMaterial;mat.uniforms.strength.value=Math.max(0,Math.min(1,(v.wave-o.userData.waveThreshold)*5))*.7}
   if(o.userData.flake!==undefined){const i=o.userData.flake,t=v.reduced?9.2:Math.max(0,v.elapsed-2800)/1000;o.visible=v.star>0;o.position.set(Math.cos(i*2.4+t*.15)*(4.7+i%3*.25),1.5+i%5*.55+Math.sin(t+i)*.12,Math.sin(i*2.4+t*.15)*(4.7+i%3*.25));o.scale.setScalar(v.star)}
  })
  const aurora=root.current.getObjectByName('art-aurora') as Mesh
  ;(aurora.material as ShaderMaterial).uniforms.strength.value=v.decorations*.5
 })
 return <group ref={root} name="art-celebration" visible={false} userData={{pickThrough:true}}>
  {pools.map((p,i)=><Pool key={i} {...p}/>)}
  {(['keeper','first-house','bakery'] as const).map((id,i)=>{
   const placement=artLayout[id],p=artWorldAnchor(id,'eaveLeft'),q=artWorldAnchor(id,'eaveRight')
   return <Pool key={id} facade position={[(p[0]+q[0])/2,1.1*placement.scale[1],placement.position[2]+1.145*placement.scale[2]]} threshold={.45+i*.08}/>
  })}
  <mesh position={[0,4.7,-.5]} name="art-aurora"><cylinderGeometry args={[artIslandRadius+2.6,artIslandRadius+2.6,3.8,96,1,true]}/><shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={curtain} transparent side={DoubleSide} depthWrite={false} blending={AdditiveBlending}/></mesh>
  {Array.from({length:24},(_,i)=><mesh key={i} userData={{flake:i}} name="celebration-snowflake"><sphereGeometry args={[.024+i%3*.008,8,6]}/><meshBasicMaterial color="#d7efff"/></mesh>)}
 </group>
}
