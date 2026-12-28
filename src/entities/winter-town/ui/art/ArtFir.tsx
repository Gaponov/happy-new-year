import { useFrame } from '@react-three/fiber'
import { type LightLevel } from '../../model/art-runtime'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Group, Mesh, MeshStandardMaterial, TubeGeometry, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, InstancedMesh, InstancedBufferAttribute, Matrix4, Shape, SphereGeometry, Vector3, Color } from 'three'
import { branchRadius, firSurface, firTiers } from '../../model/art-tree'
import { spiralBulbLevel } from '../../model/art-runtime'
import { artAnchors } from '../../model/art-layout'

function branchGeometry(radius:number,height:number){
  const rows=12, cols=8, p:number[]=[], indices:number[]=[]
  for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
    const a=-Math.PI/8+i/cols*Math.PI/4,t=j/rows,r=branchRadius(t,radius,a)
    p.push(Math.sin(a)*r,t*height,Math.cos(a)*r)
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;indices.push(a,b,c,b,d,c)
  }
  // Закрытые нижняя и боковые грани каждой отдельной ветви.
  const axis=p.length/3;p.push(0,0,0)
  for(let i=0;i<cols;i++)indices.push(axis,i+1,i)
  for(let j=0;j<rows;j++){
    const a=j*(cols+1),b=(j+1)*(cols+1)
    indices.push(axis,a,b,axis,b+cols,a+cols)
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();return g
}
function FirTier({index,open,growth}:{index:number;open:boolean;growth?:LightLevel}){
  const tier=firTiers[index],geometry=useMemo(()=>branchGeometry(tier.radius,tier.height),[tier])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  const ref=useRef<Group>(null),branches=useRef<InstancedMesh>(null),snow=useRef<InstancedMesh>(null)
  useLayoutEffect(()=>{
    // Те же 8 поворотов и трансформации снежных шапок, но два draw call.
    const rotation=new Matrix4(),snowLocal=new Matrix4().makeScale(.94,.85,.94)
    snowLocal.setPosition(0,.13,0)
    for(let i=0;i<8;i++){
      rotation.makeRotationY(i*Math.PI/4)
      branches.current?.setMatrixAt(i,rotation)
      snow.current?.setMatrixAt(i,rotation.clone().multiply(snowLocal))
    }
    for(const mesh of [branches.current,snow.current])if(mesh){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()}
  },[geometry])
  useFrame(()=>{if(ref.current&&growth){const spread=.92+.16*growth.current;ref.current.scale.set(spread,1,spread)}})
  const spread=open?1.08:.92
  return <group ref={ref} position={[0,tier.y,0]} rotation={[0,tier.angle,0]} scale={[spread,1,spread]} name={`fir-branches-${index}`}>
    <instancedMesh ref={branches} args={[geometry,undefined,8]} castShadow receiveShadow><meshStandardMaterial color={index%2?'#3e6669':'#345b61'} roughness={.95}/></instancedMesh>
    <instancedMesh ref={snow} args={[geometry,undefined,8]} castShadow receiveShadow><meshStandardMaterial color="#cfdfeb" roughness={.97}/></instancedMesh>
  </group>
}
export function ArtFir({open=false,lit=false,star=false,growth,starLevel,litProgress,echo}:{litProgress?:LightLevel;echo?:LightLevel;open?:boolean;lit?:boolean;star?:boolean;growth?:LightLevel;starLevel?:LightLevel}){
  const lastGrowth=useRef(-1),lastGlow=useRef(-1),lastEcho=useRef(-1)
  const wire=useRef<Mesh>(null),leadWire=useRef<Mesh>(null),starRef=useRef<Group>(null),bulbMat=useRef<MeshStandardMaterial>(null)

  const cable=useMemo(()=>new CatmullRomCurve3(Array.from({length:220},(_,i)=>{
    const t=i/219,y=.47+t*2.85,a=Math.PI+t*Math.PI*8,r=firSurface(y,a,growth?false:open)+.035
    return new Vector3(Math.sin(a)*r,y,Math.cos(a)*r)
  })),[open,growth])
  const lead=useMemo(()=>new CatmullRomCurve3([new Vector3(.06,artAnchors.tree.plug[1]-.01,-1.62),new Vector3(.32,artAnchors.tree.plug[1],-1.5),new Vector3(.3,artAnchors.tree.plug[1]+.08,-1.1),cable.getPoint(0)]),[cable])
  const openCable=useMemo(()=>new CatmullRomCurve3(Array.from({length:220},(_,i)=>{const t=i/219,y=.47+t*2.85,a=Math.PI+t*Math.PI*8,r=firSurface(y,a,true)+.035;return new Vector3(Math.sin(a)*r,y,Math.cos(a)*r)})),[])
  const wires=useMemo(()=>{
    const build=(closed:CatmullRomCurve3,opened:CatmullRomCurve3,count:number,r:number)=>{
      const a=new TubeGeometry(closed,count,r,5,false),b=new TubeGeometry(opened,count,r,5,false)
      a.morphAttributes.position=[b.getAttribute('position').clone()];a.morphAttributes.normal=[b.getAttribute('normal').clone()];b.dispose();return a
    }
    const openLead=new CatmullRomCurve3([new Vector3(.06,artAnchors.tree.plug[1]-.01,-1.62),new Vector3(.32,artAnchors.tree.plug[1],-1.5),new Vector3(.3,artAnchors.tree.plug[1]+.08,-1.1),openCable.getPoint(0)])
    return [build(cable,openCable,220,.009),build(lead,openLead,32,.012)]
  },[cable,lead,openCable])
  useEffect(()=>()=>wires.forEach(g=>g.dispose()),[wires])
  const matrix=useMemo(()=>new Matrix4(),[])
  useFrame(()=>{
    const t=growth?.current??Number(open)
    if(growth){
      if(wire.current?.morphTargetInfluences)wire.current.morphTargetInfluences[0]=t
      if(leadWire.current?.morphTargetInfluences)leadWire.current.morphTargetInfluences[0]=t

      if(bulbInstances.current&&lastGrowth.current!==t){
        lastGrowth.current=t
        for(let i=0;i<64;i++){const p=cable.getPoint(i/63).lerp(openCable.getPoint(i/63),t);bulbInstances.current.setMatrixAt(i,matrix.makeTranslation(p.x,p.y,p.z))}
        bulbInstances.current.instanceMatrix.needsUpdate=true;bulbInstances.current.computeBoundingSphere()
      }
    }
    const glow=litProgress?.current??Number(lit),pulse=echo?.current??0
    if(bulbInstances.current&&(lastGlow.current!==glow||lastEcho.current!==pulse)){
      lastGlow.current=glow;lastEcho.current=pulse
      for(let i=0;i<64;i++){
        const power=spiralBulbLevel(glow,i)
        const boost=1+.8*Math.abs(pulse)*Math.max(0,1-Math.abs(i/63-Math.abs(pulse))*4)
        intensity.setX(i,power*boost)
        bulbInstances.current.setColorAt(i,bulbColor.lerpColors(darkBulb,warmBulb,power))
      }
      intensity.needsUpdate=true
      if(bulbInstances.current.instanceColor)bulbInstances.current.instanceColor.needsUpdate=true
      if(bulbMat.current)bulbMat.current.emissiveIntensity=glow>0?1.8:0
    }
    if(starRef.current&&starLevel){const v=starLevel.current;starRef.current.visible=v>0;starRef.current.scale.setScalar(.6+.4*v);starRef.current.traverse(o=>{if(o instanceof Mesh)(o.material as MeshStandardMaterial).emissiveIntensity=1.2+Math.sin(v*Math.PI)*3})}
  })
  const bulbs=useMemo(()=>{const g=new SphereGeometry(.032,8,6);g.setAttribute('instanceGlow',new InstancedBufferAttribute(new Float32Array(64),1));return g},[])
  const intensity=bulbs.getAttribute('instanceGlow') as InstancedBufferAttribute
  const [darkBulb,warmBulb,bulbColor]=useMemo(()=>[new Color('#9f9e8d'),new Color('#ffe3a3'),new Color()],[])
  const bulbInstances=useRef<InstancedMesh>(null)
  useLayoutEffect(()=>{
    lastGrowth.current=-1;lastGlow.current=-1
    const mesh=bulbInstances.current;if(!mesh)return
    const matrix=new Matrix4()
    for(let i=0;i<64;i++){const p=cable.getPoint(i/63);mesh.setMatrixAt(i,matrix.makeTranslation(p.x,p.y,p.z))}
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()
  },[cable])
  const starShape=useMemo(()=>{
    const s=new Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.14:.34;if(i)s.lineTo(Math.cos(a)*r,Math.sin(a)*r);else s.moveTo(Math.cos(a)*r,Math.sin(a)*r)}s.closePath();return s
  },[])
  useEffect(()=>()=>bulbs.dispose(),[bulbs])
  return <group name="art-fir" userData={{open,lit}}>
    <mesh position={[0,.5,0]} castShadow><cylinderGeometry args={[.09,.15,1,12]}/><meshStandardMaterial color="#6e5861" roughness={1}/></mesh>
    {firTiers.map((_,i)=><FirTier key={i} index={i} open={open} growth={growth}/>)}
    <group name="art-fir-garland">
      <mesh ref={leadWire} geometry={wires[1]} onUpdate={mesh=>mesh.updateMorphTargets()}><meshStandardMaterial color="#536065" roughness={.9}/></mesh>
      <mesh ref={wire} geometry={wires[0]} onUpdate={mesh=>mesh.updateMorphTargets()}><meshStandardMaterial color="#6b6a51" roughness={.8}/></mesh>
      <instancedMesh ref={bulbInstances} args={[bulbs,undefined,64]} name="fir-bulb-instances"><meshStandardMaterial ref={bulbMat} color="#ffffff" emissive="#ffc56d" emissiveIntensity={lit?1.6:0} roughness={.65}
        onBeforeCompile={shader=>{
          shader.vertexShader='attribute float instanceGlow; varying float vInstanceGlow;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvInstanceGlow = instanceGlow;')
          shader.fragmentShader='varying float vInstanceGlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vInstanceGlow;')
        }} customProgramCacheKey={()=> 'fir-bulb-glow-v1'}/></instancedMesh>
    </group>
    <group ref={starRef} position={artAnchors.tree.star} visible={star} name="art-fir-star">
      <mesh position={[0,0,-.045]}><extrudeGeometry args={[starShape,{depth:.09,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2}]}/><meshStandardMaterial color="#fff1b7" emissive="#ffc76c" emissiveIntensity={1.2} metalness={.35} roughness={.5}/></mesh>
      <mesh position={[-.045,0,0]} rotation={[0,Math.PI/2,0]}><extrudeGeometry args={[starShape,{depth:.09,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2}]}/><meshStandardMaterial color="#fff1b7" emissive="#ffc76c" emissiveIntensity={1.2} metalness={.35} roughness={.5}/></mesh>
    </group>
  </group>
}
