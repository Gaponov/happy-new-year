import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, Group, MeshStandardMaterial, PointLight, SRGBColorSpace } from 'three'
import type { CelebrationSource } from '../model/celebration'
import type { Point } from '../model/layout'
const positions: Point[] = [[-0.75, 0, 2.65], [-0.5, 0, 1.65], [-1.4, 0, 0.55], [0.55, 0, 2.8]]
function signTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#263448'; ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = '#d4b989'; ctx.lineWidth = 10; ctx.strokeRect(12, 12, 2024, 232)
  ctx.fillStyle = '#f9dfac'; ctx.font = '76px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('ДИТ "Сервисы" и безопасности', 1024, 130)
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace
  return texture
}
export function AwakeningLights({ awakened, startedAt, celebration }: { awakened: boolean; startedAt: number | null; celebration?: CelebrationSource }) {
  const { invalidate } = useThree()
  const bulbs = useRef<(MeshStandardMaterial | null)[]>([])
  const lights = useRef<(PointLight | null)[]>([])
  const lever = useRef<Group>(null)
  const sign = useRef<MeshStandardMaterial>(null)
  const group = useRef<Group>(null)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const texture = useMemo(signTexture, [])
  useEffect(() => () => texture.dispose(), [texture])
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => { setReduced(query.matches); invalidate() }
    query.addEventListener('change', change)
    const visible = () => invalidate()
    document.addEventListener('visibilitychange', visible)
    return () => { query.removeEventListener('change', change); document.removeEventListener('visibilitychange', visible) }
  }, [invalidate])
  useEffect(() => { invalidate() }, [awakened, startedAt, reduced, invalidate])
  const value = (index: number) => {
    if (!awakened) return 0
    if (startedAt === null) return 1
    const elapsed = Date.now() - startedAt
    const t = Math.max(0, Math.min(1, (elapsed - (reduced ? 0 : index * 280)) / (reduced ? 180 : 550)))
    return t * t * (3 - 2 * t)
  }
  useFrame(() => {
    const v = celebration?.current
    const levelAt = (i: number) => Math.max(value(i), v?.active ? v.wave : 0) * (v?.dim ?? 1)
    const final = levelAt(4)
    positions.forEach((_, i) => {
      const level = levelAt(i)
      if (bulbs.current[i]) bulbs.current[i]!.emissiveIntensity = (i === 0 ? 0.4 : 0) + level * 2
      if (lights.current[i]) lights.current[i]!.intensity = (i === 0 ? 0.5 : 0) + level * 3
    })
    if (sign.current) sign.current.emissiveIntensity = final * 0.9
    if (lever.current) lever.current.rotation.x = 0.5 - value(0)
    if (group.current) group.current.userData.reactionComplete = !awakened || final === 1
    if (awakened && value(4) < 1) invalidate()
  })
  return <group ref={group} name="awakening-lights" userData={{ awakened, reactionComplete: startedAt === null }}>
    {positions.map((position, i) => <group position={position} key={i}>
      <mesh position={[0, 0.9, 0]}><boxGeometry args={[0.08, 1.8, 0.08]} /><meshStandardMaterial color="#45546d" /></mesh>
      <mesh position={[0, 1.9, 0]}><sphereGeometry args={[0.16, 12, 8]} /><meshStandardMaterial ref={material => { bulbs.current[i] = material }} color="#a49a80" emissive="#ffb958" emissiveIntensity={(i === 0 ? 0.4 : 0) + value(i) * 2} /></mesh>
      <mesh position={[0, 2.08, 0]}><coneGeometry args={[0.25, 0.15, 8]} /><meshStandardMaterial color="#b4c9d8" /></mesh>
      <pointLight ref={light => { lights.current[i] = light }} position={[0, 1.8, 0]} color="#ffb958" intensity={(i === 0 ? 0.5 : 0) + value(i) * 3} distance={3.5} decay={2} />
    </group>)}
    <group position={[-0.75, 0.8, 2.8]} userData={{ secretId: 'lamp-switch' }}>
      <mesh><boxGeometry args={[0.24, 0.32, 0.16]} /><meshStandardMaterial color="#b68c76" /></mesh>
      <group ref={lever} rotation={[0.5 - value(0), 0, 0]}>
        <mesh position={[0, 0, 0.13]}><boxGeometry args={[0.1, 0.2, 0.12]} /><meshStandardMaterial color={awakened ? '#ffe4a0' : '#dbc3a0'} /></mesh>
      </group>
    </group>
    <mesh position={[1.4, 1.18, 2.88]} name="keeper-sign">
      <boxGeometry args={[2, 0.25, 0.06]} />
      <meshStandardMaterial ref={sign} map={texture} emissiveMap={texture} emissive="#ffe1a0" emissiveIntensity={value(4) * 0.9} roughness={0.85} />
    </mesh>
  </group>
}
