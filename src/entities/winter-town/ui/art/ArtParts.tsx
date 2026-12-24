import { createContext, useContext, useEffect, useMemo, type PropsWithChildren } from 'react'
import { MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoundedBox } from '@react-three/drei'
import type { Point } from '../../model/layout'
const timber = '#55464d'

type Resources = { boxes: Map<string, RoundedBoxGeometry>; materials: Map<string, MeshStandardMaterial> }
const ResourcesContext = /* @__PURE__ */ createContext<Resources | null>(null)
export function ArtResources({children}:PropsWithChildren){
  const resources=useMemo<Resources>(()=>({boxes:new Map(),materials:new Map()}),[])
  useEffect(()=>()=>{resources.boxes.forEach(g=>g.dispose());resources.materials.forEach(m=>m.dispose())},[resources])
  return <ResourcesContext.Provider value={resources}>{children}</ResourcesContext.Provider>
}

export function SoftBox({ at, size, color, radius = .045, rotation = [0, 0, 0] }: { at: Point; size: Point; color: string; radius?: number; rotation?: Point }) {
  const pool=useContext(ResourcesContext)
  if(pool){
    const key=`${size.join(',')}/${radius}`
    if(!pool.boxes.has(key))pool.boxes.set(key,new RoundedBoxGeometry(...size,2,Math.min(radius,...size.map(x=>x/2))))
    if(!pool.materials.has(color))pool.materials.set(color,new MeshStandardMaterial({color,roughness:.88}))
    return <mesh position={at} rotation={rotation} geometry={pool.boxes.get(key)} material={pool.materials.get(color)} castShadow receiveShadow dispose={null}/>
  }
  return <RoundedBox position={at} args={size} radius={radius} smoothness={2} rotation={rotation} castShadow receiveShadow>
    <meshStandardMaterial color={color} roughness={.88} />
  </RoundedBox>
}

export function Beam({ from, to, width = .12, color = timber }: { from: Point; to: Point; width?: number; color?: string }) {
  const a = new Vector3(...from), b = new Vector3(...to), direction = b.clone().sub(a)
  const rotation = new Vector3(0, 1, 0)
  return <group position={a.add(b).multiplyScalar(.5)} quaternion={new Quaternion().setFromUnitVectors(rotation, direction.clone().normalize())}>
    <SoftBox at={[0, 0, 0]} size={[width, direction.length(), width]} color={color} radius={width * .2} />
  </group>
}
