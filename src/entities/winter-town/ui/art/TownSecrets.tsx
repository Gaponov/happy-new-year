import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Mesh, MeshStandardMaterial, Color } from 'three'
import { ease, clamp01, type LightLevel } from '../../model/art-runtime'
import { Shape, Vector2 } from 'three'
import type { Point } from '../../model/layout'
import { Beam, SoftBox } from './ArtParts'

export function Woodpile() {
  return <group name="art-woodpile" userData={{ secretId: 'woodpile' }}>
    {[[-.28, 0], [0, 0], [.28, 0], [-.14, .23], [.14, .23], [0, .45]].map(([x, y], i) => <group key={i} position={[x, y, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[.145, .14, .62, 12]} /><meshStandardMaterial color="#614d4b" roughness={.95} /></mesh>
      {[-1, 1].map(side => <group key={side} position={[0, 0, side * .316]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.113, .113, .012, 16]} /><meshStandardMaterial color="#bc9a79" roughness={1} /></mesh>
        <mesh><torusGeometry args={[.069, .006, 5, 16]} /><meshStandardMaterial color="#8d705d" /></mesh>
      </group>)}
    </group>)}
    <SoftBox at={[0, .59, 0]} size={[.55, .1, .63]} color="#d7e3ed" radius={.045} />
  </group>
}

export function Bell({ frozen = false }: { frozen?: boolean }) {
  const profile = useMemo(() => [[.018, .15], [.06, .14], [.08, .08], [.09, -.04], [.14, -.11], [.145, -.14], [.115, -.14], [.07, -.06], [.05, .07], [.018, .1]].map(([x,y])=>new Vector2(x,y)), [])
  return <group name="bell-metal">
    <mesh castShadow><latheGeometry args={[profile, 20]} /><meshStandardMaterial color={frozen ? '#90a9b5' : '#c1a06a'} metalness={.55} roughness={.42} /></mesh>
    <mesh position={[0, -.13, 0]}><sphereGeometry args={[.04, 12, 8]} /><meshStandardMaterial color="#a18c6a" metalness={.5} roughness={.4} /></mesh>
    <mesh position={[0, .17, 0]}><torusGeometry args={[.04, .011, 6, 14]} /><meshStandardMaterial color="#8e785b" /></mesh>
  </group>
}
export function BakeryBell({echo}:{echo?:LightLevel}={}) {
  const ring=useRef<Group>(null)
  useFrame(()=>{if(ring.current&&echo)ring.current.rotation.z=.32*echo.current})
  return <group name="art-bakery-bell" userData={{secretId:'bakery-bell'}}>
    <SoftBox at={[.26, .12, 0]} size={[.045, .18, .12]} color="#574f5b" radius={.018} />
    <Beam from={[.26, .12, 0]} to={[0, .24, 0]} width={.045} color="#574f5b" />
    <Beam from={[0, .24, 0]} to={[0, .15, 0]} width={.018} color="#b49b74" />
    <group ref={ring} position={[0,.15,0]}><group position={[0,-.15,0]}><Bell /></group></group>
  </group>
}
export function BakerySideDoor() {
  return <group position={[-1.28, .34, .05]} rotation={[0, -Math.PI / 2, 0]}>
    <SoftBox at={[0, .52, 0]} size={[.62, 1.04, .1]} color="#604653" />
    <group name="bakery-door-canopy"><SoftBox at={[0, 1.07, .03]} size={[.8, .12, .3]} color="#d7e3ed" /></group>
    <mesh position={[.18, .5, .08]}><sphereGeometry args={[.025, 10, 8]} /><meshStandardMaterial color="#c4a06a" metalness={.6} roughness={.4} /></mesh>
    <SoftBox at={[0, .025, .25]} size={[.85, .12, .56]} color="#93949e" />
  </group>
}
export function BakeryDisplay({ active, level }: { active: boolean;level?:LightLevel }) {
  const glass=useRef<MeshStandardMaterial>(null),left=useRef<Group>(null),right=useRef<Group>(null),pastries=useRef<Group>(null)
  const colors=useMemo(()=>[new Color('#233950'),new Color('#f0be7b')],[])
  useFrame(()=>{
    if(!level)return
    const t=ease(level.current),p=ease((t-.45)/.55)
    if(left.current)left.current.rotation.y=-2*t
    if(right.current)right.current.rotation.y=2*t
    if(glass.current){glass.current.color.lerpColors(colors[0],colors[1],t);glass.current.emissiveIntensity=.75*t}
    if(pastries.current){pastries.current.visible=p>0;pastries.current.scale.setScalar(Math.max(.01,p))}
  })
  return <group position={[-.72, 1.1, 1.14]} name="bakery-display">
    <SoftBox at={[0, 0, 0]} size={[.86, .8, .12]} color="#5d4a53" />
    <mesh position={[0, 0, .065]}><planeGeometry args={[.7, .62]} /><meshStandardMaterial ref={glass} color={active ? '#f0be7b' : '#233950'} emissive="#ffaf57" emissiveIntensity={active ? .75 : 0} /></mesh>
    {[-1, 1].map(side => <group key={side} ref={side<0?left:right} position={[side * .4, 0, .11]} rotation={[0, side * (active ? 2 : 0), 0]} name={`bakery-shutter-${side}`}>
      <SoftBox at={[-side * .2, 0, 0]} size={[.38, .68, .07]} color="#805365" />
      {[-.2, .2].map(y=><SoftBox key={y} at={[-side * .2, y, .04]} size={[.38, .045, .03]} color="#a07a83" radius={.01} />)}
    </group>)}
    <SoftBox at={[0, -.41, .15]} size={[1, .15, .43]} color="#d7e3ed" />
    <group ref={pastries} name="bakery-pastries" visible={active}>
      {[-.22, 0, .22].map((x,i)=><mesh key={x} position={[x,-.21,.17]} scale={[.09,.075,.08]} rotation={[0,0,i*.2]}><sphereGeometry args={[1,12,8]} /><meshStandardMaterial color={i===1?'#dca964':'#b77f44'} roughness={.85} /></mesh>)}
    </group>
    <SoftBox at={[0, .49, .15]} size={[1.02, .14, .36]} color="#875163" />
    {[-.33, 0, .33].map(x=><SoftBox key={x} at={[x,.49,.155]} size={[.12,.145,.37]} color="#d1c5b8" radius={.025} />)}
    <SoftBox at={[0, .58, .13]} size={[1.02,.08,.37]} color="#d7e3ed" radius={.03} />
  </group>
}

export function Weathercock({ active = false,level,echo }: { active?: boolean;level?:LightLevel;echo?:LightLevel }) {
  const axis=useRef<Group>(null)
  useFrame(()=>{if(axis.current&&level)axis.current.rotation.y=-.35+1.6*ease(level.current)+.5*(echo?.current??0)})
  const rooster = useMemo(() => {
    const s = new Shape(); s.moveTo(-.32, .03); s.bezierCurveTo(-.61,.3,-.48,.57,-.3,.32); s.lineTo(-.15,.22)
    s.bezierCurveTo(.12,.06,.22,.21,.18,.38); s.bezierCurveTo(.1,.57,.3,.65,.36,.48)
    s.lineTo(.5,.4); s.lineTo(.34,.36); s.bezierCurveTo(.38,.09,.16,-.12,-.1,-.06); s.closePath(); return s
  }, [])
  return <group name="art-weathercock" userData={{secretId:'weathercock'}}>
    <Beam from={[0,-.35,0]} to={[0,.03,0]} width={.035} color="#9c8b7c" />
    <group ref={axis} rotation={[0, active ? 1.25 : -.35, 0]} name="weathercock-axis">
      <mesh position={[0, 0, -.018]} castShadow><extrudeGeometry args={[rooster,{depth:.035,bevelEnabled:true,bevelThickness:.015,bevelSize:.015,bevelSegments:2}]} /><meshStandardMaterial color="#bd9568" metalness={.6} roughness={.5} /></mesh>
      {[0,1,2].map(i=><mesh key={i} position={[.23+i*.045,.56+Math.sin(i)*.035,0]}><sphereGeometry args={[.045,10,8]}/><meshStandardMaterial color="#9d5b68"/></mesh>)}
      <mesh position={[.3,.32,.022]} scale={[.035,.07,.025]}><sphereGeometry args={[1,10,8]}/><meshStandardMaterial color="#9d5b68"/></mesh>
      <mesh position={[-.02,.16,.032]} scale={[.14,.085,.018]}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#927651" metalness={.6} roughness={.5}/></mesh>
      <Beam from={[-.07,0,0]} to={[-.08,-.08,0]} width={.022} color="#a18a62"/>
      <Beam from={[.04,0,0]} to={[.08,-.08,0]} width={.022} color="#a18a62"/>
      <Beam from={[-.42,-.07,0]} to={[.45,-.07,0]} width={.02} color="#ab9573" />
    </group>
  </group>
}

export function Stove({ active = false,level,echo }: { active?: boolean;level?:LightLevel;echo?:LightLevel }) {
  const fire=useRef<Group>(null)
  useFrame(()=>{if(fire.current&&level){const t=ease(level.current);fire.current.visible=t>0;fire.current.scale.set(1,Math.max(.01,t)*(1+.18*Math.abs(echo?.current??0)),1);fire.current.position.y=.23*(1-t)}})
  return <group name="first-house-stove">
    <SoftBox at={[0,.3,0]} size={[.5,.6,.35]} color="#51515c" />
    <SoftBox at={[0,.33,.182]} size={[.32,.32,.035]} color="#282b35" />
    {(active||level) && <group ref={fire} name="stove-fire" visible={active}>{[-.08,0,.08].map((x,i)=><mesh key={x} position={[x,.3,.21]}><coneGeometry args={[.065,.2+i*.04,8]} /><meshStandardMaterial color="#ffd275" emissive="#ff8c35" emissiveIntensity={1.5} /></mesh>)}</group>}
    <Beam from={[.15,.6,0]} to={[.15,1.1,0]} width={.1} color="#52515d" />
  </group>
}
export function ChimneySmoke({ active = false,level,echo }: { active?: boolean;level?:LightLevel;echo?:LightLevel }) {
  const smoke=useRef<Group>(null)
  useFrame(()=>{if(smoke.current&&level){const t=ease(level.current);smoke.current.visible=t>0;
    smoke.current.children.forEach((o,i)=>{const a=ease(t*1.6-i*.12);o.position.y=(i*.16+.12)*a+.045*Math.abs(echo?.current??0);o.scale.set((.1+i*.025)*a,(.12+i*.02)*a,(.1+i*.025)*a)})
  }})
  return <group ref={smoke} name="chimney-smoke" visible={active} userData={{pickThrough:true}}>
    {[0,1,2,3,4].map(i=><mesh key={i} position={[Math.sin(i)*.07,i*.16+.12,0]} scale={[.1+i*.025,.12+i*.02,.1+i*.025]}><sphereGeometry args={[1,12,8]} /><meshStandardMaterial color="#adc0d6" transparent opacity={.3-i*.045} depthWrite={false} roughness={1} /></mesh>)}
  </group>
}
export function ShedSnow({ active = false,level }: { active?: boolean;level?:LightLevel }) {
  const snow=useRef<Group>(null)
  useFrame(()=>{if(snow.current&&level)snow.current.children.forEach((o,i)=>{
    const t=ease((level.current-i*.09)/.75)
    o.position.set(i*.2-.2+i*.04*t,.02-(2.32+i*.015)*t*t,.03+(.47+i*.12)*t)
    o.rotation.set(i*.6*t,0,i*.3*t)
  })})
  return <group ref={snow} name="roof-snow-pieces">
    {[0,1,2].map(i=><SoftBox key={i} at={active ? [i*.24-.2,-2.3-i*.015,.5+i*.12] : [i*.2-.2,.02,.03]} size={[.28,.1,.25]} color="#d7e3ed" rotation={[active?i*.6:0,0,active?i*.3:0]} radius={.04} />)}
  </group>
}

export function TreePlug() {
  return <group name="art-tree-plug" userData={{secretId:'tree-plug'}}>
    <SoftBox at={[0,0,0]} size={[.16,.13,.26]} color="#6e555e" radius={.035} />
    {[-1,1].map(x=><Beam key={x} from={[x*.045,0,.13]} to={[x*.045,0,.21]} width={.021} color="#af9a78" />)}
    <Beam from={[0,0,-.13]} to={[.06,-.01,-.4]} width={.027} color="#536065" />
  </group>
}
export function Mitten() {
  const shape = useMemo(()=>{
    const s=new Shape(); s.moveTo(-.09,-.13); s.lineTo(.08,-.13); s.lineTo(.1,-.02); s.bezierCurveTo(.25,.03,.24,.14,.12,.1)
    s.lineTo(.1,.21); s.bezierCurveTo(.09,.35,-.12,.35,-.12,.18); s.closePath(); return s
  },[])
  return <group name="art-mitten" rotation={[.35,0,-.4]} userData={{secretId:'mitten'}}>
    <mesh castShadow><extrudeGeometry args={[shape,{depth:.08,bevelSize:.025,bevelThickness:.025,bevelSegments:2}]} /><meshStandardMaterial color="#915568" roughness={.95} /></mesh>
    <SoftBox at={[0,-.1,.04]} size={[.22,.08,.13]} color="#d5c6c1" radius={.025} />
    <Beam from={[-.04,.12,.103]} to={[.06,.12,.103]} width={.012} color="#d7c6c1" />
    <Beam from={[.01,.07,.103]} to={[.01,.17,.103]} width={.012} color="#d7c6c1" />
  </group>
}
export function Snowman({ active = false,level,echo }: { active?: boolean;level?:LightLevel;echo?:LightLevel }) {
  const body=useRef<Group>(null),arm=useRef<Group>(null)
  useFrame(()=>{if(!level)return;const t=level.current,rise=ease(t/.55),wave=clamp01((t-.55)/.45)
    if(body.current){body.current.visible=rise>0;body.current.position.y=-1.7*(1-rise)}
    if(arm.current)arm.current.rotation.z=-.25+1.4*rise+.35*Math.sin(wave*Math.PI*4)*Math.sin(wave*Math.PI)+.55*(echo?.current??0)
  })
  return <group name="art-snowman">
    <mesh position={[0,.12,0]} scale={[.85,.3,.7]} receiveShadow><sphereGeometry args={[1,24,12]} /><meshStandardMaterial color="#d7e3ed" roughness={1} /></mesh>
    <group ref={body} position={[0,active?0:-1.7,0]} visible={active} name="snowman-body">
      {[[.45,.46],[1.02,.32],[1.48,.24]].map(([y,r])=><mesh key={y} position={[0,y,0]} castShadow><sphereGeometry args={[r,24,14]} /><meshStandardMaterial color="#d7e3ed" roughness={.93} /></mesh>)}
      <mesh position={[0,1.62,0]} castShadow><cylinderGeometry args={[.27,.28,.1,24]} /><meshStandardMaterial color="#77465a" /></mesh>
      <mesh position={[0,1.74,0]}><cylinderGeometry args={[.17,.2,.2,24]} /><meshStandardMaterial color="#684453" /></mesh>
      <mesh position={[0,1.1,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.285,.06,8,24]} /><meshStandardMaterial color="#a56673" /></mesh>
      <SoftBox at={[.15,.91,.29]} size={[.11,.34,.06]} color="#a56673" radius={.025} rotation={[0,0,.2]} />
      {[-1,1].map(side=><mesh key={side} position={[side*.08,1.51,.218]}><sphereGeometry args={[.025,10,8]} /><meshStandardMaterial color="#354255" /></mesh>)}
      <mesh position={[0,1.44,.28]} rotation={[Math.PI/2,0,0]}><coneGeometry args={[.045,.22,10]} /><meshStandardMaterial color="#c77c4a" /></mesh>
      {[.65,.85,1.02].map(y=><mesh key={y} position={[0,y,.31]}><sphereGeometry args={[.028,10,8]} /><meshStandardMaterial color="#42536b" /></mesh>)}
      <Beam from={[-.25,1.04,0]} to={[-.66,.92,.07]} width={.035} color="#826b62" />
      <group ref={arm} position={[.26,1.03,0]} rotation={[0,0,active?1.15:-.25]} name="snowman-waving-arm">
        <Beam from={[0,0,0]} to={[.46,.05,.05]} width={.035} color="#826b62" />
        <Beam from={[.35,.04,.05]} to={[.4,.2,.05]} width={.025} color="#826b62" />
      </group>
    </group>
  </group>
}
export function FrozenBell({ active = false,level,echo }: { active?: boolean;level?:LightLevel;echo?:LightLevel }) {
  const ice=useRef<Mesh>(null),cracks=useRef<Group>(null),bell=useRef<Group>(null)
  useFrame(()=>{if(!level)return;const t=level.current,melt=ease((t-.25)/.65)
    if(ice.current){ice.current.visible=melt<1;ice.current.scale.set(.29*(1-melt),.21*(1-melt),.26*(1-melt));(ice.current.material as MeshStandardMaterial).opacity=.72*(1-melt)}
    if(cracks.current){cracks.current.visible=t<.9;cracks.current.scale.setScalar(1+.25*Math.sin(t*Math.PI))}
    if(bell.current){bell.current.rotation.z=.2*Math.sin(melt*Math.PI*4)*Math.sin(melt*Math.PI)+.35*(echo?.current??0)}
  })
  return <group name="art-frozen-bell" userData={{secretId:'frozen-bell'}}>
    <group ref={bell}><Bell frozen={!active} /></group>
    <mesh ref={ice} visible={!active} position={[0,.015,0]} scale={[.29,.21,.26]}><icosahedronGeometry args={[1,2]} /><meshStandardMaterial color="#8bc9df" transparent opacity={.72} roughness={.24} metalness={.05} depthWrite={false} /></mesh>
    <group ref={cracks} name="ice-cracks" visible={!active}>
      {[0,1,2,3,4].map(i=><Beam key={i} from={[0,0,.26]} to={[Math.sin(i*2.4)*.15,.015+Math.cos(i*2.4)*.14,.18]} width={.012} color="#e0f6ff" />)}
    </group>
  </group>
}
