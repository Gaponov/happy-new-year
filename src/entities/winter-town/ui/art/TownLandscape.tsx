import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ease, clamp01, type LightLevel } from '../../model/art-runtime'
import { BufferGeometry, MeshStandardMaterial, CanvasTexture, CatmullRomCurve3, Float32BufferAttribute, SRGBColorSpace, Vector3, Group, Mesh, PointLight } from 'three'
import { artPaths, artLayout, artAnchors, artStreamSurfaceY, artIslandRadius, type ArtLayout } from '../../model/art-layout'
import type { Point } from '../../model/layout'
import { Beam, SoftBox } from './ArtParts'

export function islandGeometry(radius = artIslandRadius) {
  const segments = 72, p: number[] = [], idx: number[] = []
  const rings = [[0, .04], [.96, .04], [1, -.18], [.94, -.65], [.7, -1.35], [.27, -1.8]]
  for (const [r,y] of rings) for(let i=0;i<segments;i++) {
    const a=i/segments*Math.PI*2, edge=1+.025*Math.sin(a*7)+.018*Math.cos(a*11)
    p.push(Math.cos(a)*radius*r*edge,y+(r>0&&y<0?.045*Math.sin(a*13):0),Math.sin(a)*radius*r*edge)
  }
  for(let j=0;j<rings.length-1;j++) for(let i=0;i<segments;i++) {
    const a=j*segments+i,b=j*segments+(i+1)%segments,c=a+segments,d=b+segments
    idx.push(a,b,c,b,d,c)
  }
  const bottom=p.length/3; p.push(0,-1.85,0)
  for(let i=0;i<segments;i++)idx.push(bottom,(rings.length-1)*segments+i,(rings.length-1)*segments+(i+1)%segments)
  const g=new BufferGeometry(); g.setAttribute('position',new Float32BufferAttribute(p,3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
function IslandBase() {
  const geometry=useMemo(()=>islandGeometry(),[])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  return <group name="art-island">
    <mesh geometry={geometry} receiveShadow castShadow><meshStandardMaterial color="#59677e" roughness={1} /></mesh>
    <mesh position={[0,.045,0]} scale={[artIslandRadius-.08,.16,artIslandRadius-.08]} receiveShadow><sphereGeometry args={[1,64,16]} /><meshStandardMaterial color="#cdddeb" roughness={.96} /></mesh>
    {Array.from({length:38},(_,i)=>{
      const a=i/38*Math.PI*2,r=(artIslandRadius-.17)*(1+.025*Math.sin(a*7)+.018*Math.cos(a*11))
      return <group key={i} position={[Math.cos(a)*r,-.15,Math.sin(a)*r]} rotation={[0,-a,0]}>
        <mesh scale={[.32,.22,.46]} castShadow><icosahedronGeometry args={[1,1]} /><meshStandardMaterial color={i%2?'#76849a':'#687890'} roughness={1} /></mesh>
        <mesh position={[0,.17,0]} scale={[.35,.13,.48]} receiveShadow><sphereGeometry args={[1,12,8]} /><meshStandardMaterial color="#d7e3ed" roughness={1} /></mesh>
      </group>
    })}
  </group>
}
function River() {
  const geometry=useMemo(()=>{
    const p:number[]=[],idx:number[]=[]
    for(let i=0;i<=40;i++){
      const z=-5.3+i/40*9.8,x=artLayout.bridge.position[0]+.22*Math.sin(z*1.1)
      p.push(x-.34,artStreamSurfaceY,z,x+.34,artStreamSurfaceY,z)
      if(i<40){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}
    }
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g
  },[])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  return <group name="art-frozen-stream">
    <mesh geometry={geometry} name="stream-surface"><meshStandardMaterial color="#7da9bf" roughness={.35} metalness={.16}/></mesh>
    {Array.from({length:22},(_,i)=>{
      const z=-5.3+i/21*9.8,x=artLayout.bridge.position[0]+.22*Math.sin(z*1.1)
      return [-1,1].map(s=><mesh key={`${i}-${s}`} position={[x+s*.44,.2,z]} scale={[.2,.12,.32]} receiveShadow><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#d7e3ed" roughness={1}/></mesh>)
    })}
  </group>
}
export function StreamGlints({active=false,level,echo}:{active?:boolean;level?:LightLevel;echo?:LightLevel}){
  const root=useRef<Group>(null)
  useFrame(()=>{if(!root.current||!level)return
    const t=ease((level.current-.3)/.7);root.current.visible=t>0
    root.current.children.forEach((o,i)=>{const a=clamp01(t*1.5-i/21*.5);o.visible=a>0;(o as Mesh<BufferGeometry,MeshStandardMaterial>).material.emissiveIntensity=a*1.3*(1+.5*Math.abs(echo?.current??0))})
  })
  return <group ref={root} name="stream-glints" visible={active} userData={{pickThrough:true}}>
    {Array.from({length:21},(_,i)=>{
      const z=-5.3+i*.46,x=artLayout.bridge.position[0]+.22*Math.sin(z*1.1)
      return <mesh key={i} position={[x+(i%2?.13:-.13),artStreamSurfaceY+.005,z]} rotation={[-Math.PI/2,0,i]}><planeGeometry args={[.13,.025]} /><meshStandardMaterial color="#cdf6ff" emissive="#83d7f0" emissiveIntensity={1.3} /></mesh>
    })}
  </group>
}
const bridgeDeck=(x:number)=>.38+.35*Math.cos(x/1.25*Math.PI/2)
function BridgeGarland({side,level}:{side:number;level?:LightLevel}){
  const root=useRef<Group>(null)
  useFrame(()=>{if(root.current&&level)root.current.traverse(o=>{if(o.name==='bridge-garland-bulb')(o as Mesh<BufferGeometry,MeshStandardMaterial>).material.emissiveIntensity=2*ease((level.current-.45)/.55)})})
  const cable=useMemo(()=>new CatmullRomCurve3(Array.from({length:65},(_,i)=>{
    const t=i/64,x=-1.2+t*2.4
    return new Vector3(x,bridgeDeck(x)+.45-.04*Math.sin(t*Math.PI*4)**2,side*.49)
  })),[side])
  return <group ref={root} name={`bridge-garland-${side}`}>
    <mesh><tubeGeometry args={[cable,64,.009,5,false]}/><meshStandardMaterial color="#73624f" roughness={.85}/></mesh>
    {[-1.2,-.6,0,.6,1.2].map(x=><mesh key={x} position={[x,bridgeDeck(x)+.45,side*.49]}><sphereGeometry args={[.023,8,6]}/><meshStandardMaterial color="#ac9270" metalness={.35} roughness={.55}/></mesh>)}
    {Array.from({length:18},(_,i)=>{
      const p=cable.getPoint((i+.5)/18);p.y-=.028
      return <mesh key={i} position={p} name="bridge-garland-bulb"><sphereGeometry args={[.033,8,6]}/><meshStandardMaterial color="#ffe2a0" emissive="#ffba5d" emissiveIntensity={2} roughness={.5}/></mesh>
    })}
  </group>
}
export function ArtBridge({active=false,level}:{active?:boolean;level?:LightLevel}){
  const deck=bridgeDeck,root=useRef<Group>(null),light=useRef<PointLight>(null)
  useFrame(()=>{if(!root.current||!level)return
    const melt=ease((level.current-.22)/.65)
    root.current.traverse(o=>{if(o.name==='bridge-ice-layer'){o.visible=melt<1;o.scale.set(1-melt,Math.max(.01,1-melt),1-melt)}})
    if(light.current)light.current.intensity=.9*ease((level.current-.45)/.55)
  })
  return <group ref={root} name="art-bridge" userData={{ active }}>
    {(active||level)&&<group name="bridge-garlands"><BridgeGarland side={-1} level={level}/><BridgeGarland side={1} level={level}/><pointLight ref={light} position={[0,1,0]} intensity={active ? .9 : 0} color="#ffc573" distance={2.2} decay={2}/></group>}
    <Beam from={[0,deck(0)-.06,0]} to={[0,artAnchors.bridge.bell[1]+.17,0]} width={.018} color="#a6a7af"/>
    {Array.from({length:13},(_,i)=>{
      const x=-1.2+i*.2
      return <group key={i} position={[x,deck(x),0]}>
        <SoftBox at={[0,0,0]} size={[.195,.12,.86]} color={(active||level) ? (i%2 ? '#a48673' : '#92715f') : (i%2 ? '#8b9caf' : '#7b8fa6')} radius={.025}/>
        {(active||level) ? [-1,1].map(side=><SoftBox key={side} at={[0,.08,side*.35]} size={[.19,.06,.13]} color="#d7e3ed" radius={.025}/>) : <SoftBox at={[0,.08,0]} size={[.19,.07,.84]} color="#ccdeed" radius={.025}/>}
        {!active&&!level&&i%2===0&&[-1,1].map(side=><mesh key={side} position={[0,-.16,side*.39]} rotation={[Math.PI,0,0]}><coneGeometry args={[.045,.34+(i%3)*.06,7]}/><meshStandardMaterial color="#a4cbdf" transparent opacity={.8} roughness={.3}/></mesh>)}
        {level&&<group name="bridge-ice-layer"><SoftBox at={[0,.015,0]} size={[.198,.138,.865]} color={i%2?'#8b9caf':'#7b8fa6'} radius={.025}/><SoftBox at={[0,.09,0]} size={[.19,.07,.84]} color="#ccdeed" radius={.025}/>
          {i%2===0&&[-1,1].map(side=><mesh key={side} position={[0,-.16,side*.39]} rotation={[Math.PI,0,0]}><coneGeometry args={[.045,.34+(i%3)*.06,7]}/><meshStandardMaterial color="#a4cbdf" transparent opacity={.8} roughness={.3}/></mesh>)}</group>}

      </group>
    })}
    {[-1,1].map(side=><group key={side}>
      {[-1.2,-.6,0,.6,1.2].map(x=><SoftBox key={x} at={[x,deck(x)+.24,side*.44]} size={[.095,.7,.095]} color="#786e7b" radius={.02}/>)}
      {Array.from({length:8},(_,i)=>{
        const x=-1.2+i*.3
        return <group key={i}><Beam from={[x,deck(x)+.56,side*.44]} to={[x+.3,deck(x+.3)+.56,side*.44]} width={.085} color="#9c9aaa"/><Beam from={[x,deck(x)+.61,side*.44]} to={[x+.3,deck(x+.3)+.61,side*.44]} width={.07} color="#d7e3ed"/></group>
      })}
    </group>)}
    {[-1,1].map(s=><SoftBox key={s} at={[s*1.16,.19,0]} size={[.34,.4,.98]} color="#7f8494" radius={.08}/>)}
  </group>
}
function Arch({level,lit=false}:{level?:LightLevel;lit?:boolean}){
  const material=useRef<MeshStandardMaterial>(null)
  useFrame(()=>{if(material.current&&level)material.current.emissiveIntensity=level.current*1.35})
  const [texture,emission]=useMemo(()=>{
    const paint=(glow:boolean)=>{
      const c=document.createElement('canvas');c.width=2048;c.height=256
      const ctx=c.getContext('2d')!;ctx.fillStyle=glow?'#000000':'#283440';ctx.fillRect(0,0,2048,256);ctx.strokeStyle=glow?'#c8c8c8':'#b49b78';ctx.lineWidth=7;ctx.strokeRect(34,18,1980,220)
      const text='ДИТ "Сервисы" и безопасности', maxWidth=1792
      ctx.fillStyle=glow?'#ffffff':'#e7d8b8';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font='bold 138px Georgia'
      // Подгонка размера, а не сжатие букв: остаются поля между текстом и рамкой.
      const size=Math.floor(138*Math.min(1,maxWidth/ctx.measureText(text).width))
      ctx.font=`bold ${size}px Georgia`;ctx.fillText(text,1024,133)
      const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;return t
    }
    return [paint(false),paint(true)]
  },[])
  useEffect(()=>()=>{texture.dispose();emission.dispose()},[texture,emission])
  return <group name="art-entry-arch">
    {[-1,1].map(s=><group key={s} name={`arch-support-${s}`}>
      <SoftBox at={[s*1.1,.865,0]} size={[.16,1.73,.18]} color="#74616a"/>
      <SoftBox at={[s*1.1,.13,0]} size={[.35,.3,.36]} color="#8d8a96"/>
      <Beam from={[s*1.1,1.35,0]} to={[s*.6,1.69,0]} width={.12} color="#74616a"/>
    </group>)}
    <SoftBox at={[0,1.9,0]} size={[3.04,.40,.24]} color="#6e5964"/>
    <SoftBox at={[0,2.14,0]} size={[3.14,.1,.34]} color="#d7e3ed"/>
    <mesh position={[0,1.9,.126]} name="entrance-arch-sign" userData={{text:'ДИТ "Сервисы" и безопасности'}}><planeGeometry args={[2.90,.3625]}/><meshStandardMaterial ref={material} map={texture} emissiveMap={emission} emissive="#ffc46d" emissiveIntensity={lit?1.35:0} roughness={.85}/></mesh>
  </group>
}
function Fence(){
  const pts=Array.from({length:15},(_,i)=>{
    const a=Math.PI*.94+i/14*Math.PI*1.0;return [Math.cos(a)*(artIslandRadius-.75),0,Math.sin(a)*(artIslandRadius-.75)] as Point
  })
  return <group name="art-yard-fence">
    {pts.map((p,i)=><group position={p} key={i}><SoftBox at={[0,.37,0]} size={[.11,.74,.12]} color="#8a7981"/><SoftBox at={[0,.77,0]} size={[.19,.13,.2]} color="#d7e3ed"/></group>)}
    {pts.slice(1).map((p,i)=><group key={i}>{[.3,.58].map(y=><Beam key={y} from={[pts[i][0],y,pts[i][2]]} to={[p[0],y,p[2]]} width={.075} color="#91828c"/>)}</group>)}
  </group>
}
export function TownLandscape({layout=artLayout,archLevel,archLit}:{layout?:ArtLayout;archLevel?:LightLevel;archLit?:boolean}){
  return <group name="art-landscape"><IslandBase/><River/><GardenDetails/>
    <mesh position={[-.6,.208,1.2]} rotation={[-Math.PI/2,0,0]} receiveShadow><circleGeometry args={[1.15,40]}/><meshStandardMaterial color="#9aaabb" roughness={1}/></mesh>
    {artPaths.map((points,i)=><group key={i}>{points.slice(1).map((p,j)=>{
      const a=new Vector3(...points[j]),b=new Vector3(...p),len=a.distanceTo(b),mid=a.add(b).multiplyScalar(.5)
      return <SoftBox key={j} at={[mid.x,.21,mid.z]} size={[.45,.035,len+.12]} color="#a3b2c2" radius={.015} rotation={[0,Math.atan2(p[0]-points[j][0],p[2]-points[j][2]),0]}/>
    })}</group>)}
    <group position={[-4.2,.1,-4.1]} rotation={[0,.4,0]} name="rear-yard-bench">
      {[-1,1].map(x=>[-1,1].map(z=><SoftBox key={`${x}-${z}`} at={[x*.48,.18,z*.16]} size={[.09,.36,.09]} color="#71616e"/>))}
      <SoftBox at={[0,.4,0]} size={[1.18,.1,.48]} color="#94828b"/>
      <SoftBox at={[0,.47,0]} size={[1.2,.08,.49]} color="#d7e3ed"/>
      {[-1,1].map(x=><SoftBox key={x} at={[x*.48,.68,-.19]} size={[.08,.54,.08]} color="#71616e"/>)}
      <SoftBox at={[0,.79,-.19]} size={[1.15,.18,.09]} color="#94828b"/>
      <SoftBox at={[0,.9,-.19]} size={[1.18,.07,.15]} color="#d7e3ed"/>
    </group>
    <group position={layout.arch.position} rotation={[0,layout.arch.rotation,0]} scale={layout.arch.scale}><Arch level={archLevel} lit={archLit}/></group><Fence/>
    {[[-3.9,.2,-.7],[-.65,.18,-4.4],[2.5,.18,-3.3],[-4.3,.16,2.3]].map((p,i)=><group key={i} position={p as Point}>
      <mesh scale={[.4,.22,.31]}><sphereGeometry args={[1,16,10]}/><meshStandardMaterial color="#9cabbc" roughness={1}/></mesh>
      <mesh position={[0,.11,0]} scale={[.43,.19,.32]}><sphereGeometry args={[1,16,10]}/><meshStandardMaterial color="#d7e3ed" roughness={1}/></mesh>
    </group>)}
  </group>
}

// Низкий повторяющийся декор оставляет проходы и тайники открытыми.
function GardenDetails(){
  return <group name="town-garden-details">
    {[[-1.85,.2,1.35],[-4.7,.2,.15],[1,.2,-3.15]].map((p,i)=><group key={i} position={p as Point} rotation={[0,i*.7,0]} name="snowy-berry-planter">
      <SoftBox at={[0,.14,0]} size={[.66,.28,.46]} color="#796875" radius={.05}/>
      <SoftBox at={[0,.3,0]} size={[.73,.09,.52]} color="#a79a9e" radius={.035}/>
      {[-1,0,1].map(n=><group key={n} position={[n*.2,.36,(n%2)*.08]}>
        <mesh scale={[.21,.17,.19]} castShadow><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#526e70" roughness={1}/></mesh>
        <mesh position={[0,.1,0]} scale={[.22,.1,.2]} receiveShadow><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#d7e3ed" roughness={1}/></mesh>
        <mesh position={[.12,.025,.13]}><sphereGeometry args={[.035,8,6]}/><meshStandardMaterial color="#975568" roughness={.9}/></mesh>
      </group>)}
    </group>)}
    <group position={[-1.35,.2,3.9]} name="square-garden-bench">
      {[-1,1].map(x=>[-1,1].map(z=><SoftBox key={`${x}-${z}`} at={[x*.48,.18,z*.16]} size={[.075,.36,.075]} color="#6e6270"/>))}
      <SoftBox at={[0,.38,0]} size={[1.18,.1,.46]} color="#9a8188"/>
      <SoftBox at={[0,.45,0]} size={[1.2,.06,.47]} color="#d7e3ed" radius={.025}/>
      {[-1,1].map(x=><SoftBox key={x} at={[x*.48,.57,-.2]} size={[.075,.48,.075]} color="#6e6270"/>)}
      <SoftBox at={[0,.72,-.2]} size={[1.15,.16,.08]} color="#9a8188"/>
      <SoftBox at={[0,.82,-.2]} size={[1.18,.055,.13]} color="#d7e3ed" radius={.02}/>
    </group>
    <group position={[-4.7,.2,-.55]} name="small-garden-fence">
      {[-.5,0,.5].map(x=><SoftBox key={x} at={[x,.22,0]} size={[.08,.44,.08]} color="#a59099" radius={.02}/>)}
      <SoftBox at={[0,.27,0]} size={[1.16,.065,.065]} color="#aa96a0"/>
      <SoftBox at={[0,.46,0]} size={[1.16,.06,.12]} color="#d7e3ed" radius={.025}/>
    </group>
    {[-.95,-1.48].map((x,i)=><group key={x} position={[x,.2,-3.3-i*.2]} name="snowy-garden-stump">
      <mesh position={[0,.14,0]} castShadow><cylinderGeometry args={[.16,.19,.28,10]}/><meshStandardMaterial color="#85727a" roughness={1}/></mesh>
      <mesh position={[0,.29,0]} scale={[.2,.07,.19]}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#d7e3ed" roughness={1}/></mesh>
    </group>)}
  </group>
}
