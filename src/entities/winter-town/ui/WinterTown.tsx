import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, DirectionalLight } from 'three'
import type { CelebrationSource } from '../model/celebration'
import { TownCelebration } from './TownCelebration'
import { AwakeningLights } from './AwakeningLights'
import { houses, secrets, type Point, type SecretId } from '../model/layout'

function Box({ position, size, color, children }: { position: Point; size: Point; color: string; children?: ReactNode }) {
  return <mesh position={position}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.9} />{children}</mesh>
}
function Fir({ position, celebration }: { position: Point; celebration?: CelebrationSource }) {
  const fir = useRef<Group>(null)
  useFrame(() => { if (fir.current) { const t = celebration?.current.decorations ?? 0; fir.current.scale.set(1 + t * 0.12, 1 + t * 0.08, 1 + t * 0.12) } })
  return <group ref={fir} position={position}>
    <Box position={[0, 0.35, 0]} size={[0.18, 0.7, 0.18]} color="#775b65" />
    {[0, 1, 2].map(level => <group key={level} position={[0, 0.85 + level * 0.55, 0]}>
      <mesh><coneGeometry args={[1.05 - level * 0.25, 1.4, 8]} /><meshStandardMaterial color="#335b62" /></mesh>
      <mesh position={[0, 0.16, 0]}><coneGeometry args={[0.93 - level * 0.25, 1.15, 8]} /><meshStandardMaterial color="#d0e0ec" /></mesh>
    </group>)}
  </group>
}
function Detail({ detail, active }: { detail: typeof secrets[number]; active: boolean }) {
  const color = active ? '#ffe4a0' : detail.shape === 'ice' ? '#91c6db' : '#bc8b87'
  const material = <meshStandardMaterial color={color} emissive={active ? '#ffb84e' : '#000000'} emissiveIntensity={active ? 1.5 : 0} roughness={0.5} />
  return <group position={detail.position} userData={{ secretId: detail.id }}>
    {detail.shape === 'wood' ? [0, 1, 2].map(i => <mesh key={i} position={[(i - 1) * 0.2, i === 1 ? 0.16 : 0, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 0.4, 8]} />{material}</mesh>)
      : detail.shape === 'bell' || detail.shape === 'ice' ? <>
        <mesh><coneGeometry args={[0.17, 0.26, 12]} />{material}</mesh>
        <mesh position={[0, -0.15, 0]}><sphereGeometry args={[0.06, 8, 8]} />{material}</mesh>
      </> : detail.shape === 'bird' ? <>
        <mesh><sphereGeometry args={[0.17, 8, 6]} />{material}</mesh>
        <mesh position={[0.15, 0.15, 0]}><sphereGeometry args={[0.1, 8, 6]} />{material}</mesh>
        <mesh position={[-0.2, 0.06, 0]} rotation={[0, 0, -0.6]}><coneGeometry args={[0.13, 0.3, 4]} />{material}</mesh>
        <Box position={[0, -0.25, 0]} size={[0.035, 0.4, 0.035]} color="#b4bed0" />
      </> : <mesh rotation={detail.shape === 'mitten' ? [0, 0, -0.5] : [0, 0, 0]}><boxGeometry args={detail.shape === 'switch' ? [0.2, 0.28, 0.16] : [0.23, 0.18, 0.28]} />{material}</mesh>}
    {detail.shape === 'mitten' && <mesh position={[0.14, 0, 0]}><sphereGeometry args={[0.09, 8, 8]} />{material}</mesh>}
    {detail.shape === 'plug' && <Box position={[0, 0, -0.19]} size={[0.12, 0.07, 0.18]} color="#859bab" />}
  </group>
}
export function WinterTown({ active, awakened = false, startedAt = null, celebration }: { active: SecretId | null; awakened?: boolean; startedAt?: number | null; celebration?: CelebrationSource }) {
  const moon = useRef<DirectionalLight>(null)
  useFrame(() => { if (moon.current) moon.current.intensity = 3 * (celebration?.current.dim ?? 1) })
  return <group>
    <ambientLight intensity={0.9} color="#a6c4ff" />
    <directionalLight ref={moon} position={[-3, 8, 5]} intensity={3} color="#deedff" />
    <directionalLight position={[4, 4, -5]} intensity={2} color="#89a9e3" />
    <mesh position={[0, -0.7, 0]}><cylinderGeometry args={[4.2, 2.9, 1.35, 12]} /><meshStandardMaterial color="#415773" flatShading /></mesh>
    <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[4.25, 4.3, 0.22, 12]} /><meshStandardMaterial color="#c7daea" roughness={1} /></mesh>
    <mesh position={[-0.6, 0.045, 0.8]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.15, 24]} /><meshStandardMaterial color="#8fa6bd" /></mesh>
    <Box position={[-0.1, 0.04, 1.9]} size={[0.65, 0.035, 1.6]} color="#a4b9ce" />
    <Box position={[-1.3, 0.04, -0.05]} size={[0.5, 0.035, 2]} color="#a4b9ce" />
    <Box position={[2.75, 0.05, -1]} size={[0.65, 0.04, 4.4]} color="#7096b6" />
    {houses.map(house => <group key={house.id} position={house.position}>
      <Box position={[0, house.height / 2, 0]} size={[1.35, house.height, 1.3]} color={house.color} />
      <mesh position={[0, house.height + 0.3, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[1.15, 0.7, 4]} /><meshStandardMaterial color="#e0eaf4" /></mesh>
      <Box position={[0, 0.55, 0.66]} size={[0.33, 0.7, 0.03]} color="#35495f" />
      <Box position={[-0.4, house.height * 0.7, 0.67]} size={[0.25, 0.28, 0.03]} color="#283c55" />
      <Box position={[0.4, house.height * 0.7, 0.67]} size={[0.25, 0.28, 0.03]} color="#283c55" />
    </group>)}
    <Fir position={[0.65, 0, 0.8]} celebration={celebration} />
    <Box position={[2.85, 0.7, -1.1]} size={[1.45, 0.16, 0.8]} color="#72869c" />
    {[-1, 1].map(side => <group key={side}>
      <Box position={[2.85, 1.02, -1.1 + side * 0.38]} size={[1.5, 0.09, 0.08]} color="#bbcddf" />
      {[2.2, 3.5].map(x => <Box key={x} position={[x, 0.48, -1.1 + side * 0.3]} size={[0.12, 0.95, 0.12]} color="#6e8299" />)}
    </group>)}
    <mesh position={[1.4, 0.02, -2.9]} scale={[0.7, 0.25, 0.5]}><sphereGeometry args={[1, 16, 8]} /><meshStandardMaterial color="#e0eaf3" /></mesh>
    <AwakeningLights awakened={awakened} startedAt={startedAt} celebration={celebration} />
    {celebration && <TownCelebration celebration={celebration} />}
    {secrets.filter(detail => detail.id !== 'lamp-switch').map(detail => <Detail key={detail.id} detail={detail} active={active === detail.id} />)}
  </group>
}
