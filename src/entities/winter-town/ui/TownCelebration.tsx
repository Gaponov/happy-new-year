import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, Group, Mesh, ShaderMaterial, Shape, CatmullRomCurve3, QuadraticBezierCurve3, Vector3 } from 'three'
import { houses, type Point } from '../model/layout'
import type { CelebrationSource } from '../model/celebration'

function Glow({ position, radius = 0.045, color = '#ffcf73' }: { position: Point; radius?: number; color?: string }) {
  return <mesh position={position}><sphereGeometry args={[radius, 8, 6]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} /></mesh>
}

// Свет лежит на поверхности: мягкий край задаётся UV, без воздушных лучей.
const softVertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const poolFragment = `varying vec2 vUv; uniform float strength;
void main() { float glow = pow(max(0.0, 1.0 - length(vUv - 0.5) * 2.0), 2.2); gl_FragColor = vec4(1.0, 0.68, 0.22, glow * strength); }`
function SurfaceGlow({ position, radius, threshold, facade = false }: { position: Point; radius: number; threshold: number; facade?: boolean }) {
  const uniforms = useMemo(() => ({ strength: { value: 0 } }), [])
  return <mesh position={position} rotation={facade ? [0, 0, 0] : [-Math.PI / 2, 0, 0]} userData={{ waveThreshold: threshold }}>
    <planeGeometry args={[radius * 2, radius * 2]} />
    <shaderMaterial uniforms={uniforms} vertexShader={softVertex} fragmentShader={poolFragment} transparent depthWrite={false} blending={AdditiveBlending} />
  </mesh>
}

function Garland({ from, to, sag = 0.18, count = 15 }: { from: Point; to: Point; sag?: number; count?: number }) {
  const curve = useMemo(() => {
    const a = new Vector3(...from), b = new Vector3(...to)
    const middle = a.clone().add(b).multiplyScalar(0.5); middle.y -= sag * 2
    return new QuadraticBezierCurve3(a, middle, b)
  }, [from[0], from[1], from[2], to[0], to[1], to[2], sag])
  return <group name="anchored-garland">
    <mesh><tubeGeometry args={[curve, 32, 0.009, 5, false]} /><meshStandardMaterial color="#575342" roughness={1} /></mesh>
    {[from, to].map((point, i) => <mesh key={`hook-${i}`} position={point}><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color="#8a7355" metalness={0.4} roughness={0.6} /></mesh>)}
    {Array.from({ length: count }, (_, i) => {
      const p = curve.getPoint((i + 0.5) / count)
      return <Glow key={i} position={[p.x, p.y - 0.025, p.z]} color={i % 5 ? '#ffd48a' : '#db9aab'} />
    })}
  </group>
}

// Радиус огибающей тех же хвойных и снежных конусов, что рисует Fir.
function branchRadius(y: number) {
  let radius = 0
  for (let level = 0; level < 3; level++) {
    for (const [center, height, base] of [[0.85 + level * 0.55, 1.4, 1.05 - level * 0.25], [1.01 + level * 0.55, 1.15, 0.93 - level * 0.25]]) {
      const bottom = center - height / 2
      if (y >= bottom && y <= bottom + height) radius = Math.max(radius, base * (1 - (y - bottom) / height))
    }
  }
  return radius
}
function TreeGarland() {
  const curve = useMemo(() => new CatmullRomCurve3(Array.from({ length: 180 }, (_, i) => {
    const t = i / 179, y = 0.4 + t * 2.22, angle = t * Math.PI * 8, r = branchRadius(y) + 0.025
    return new Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r)
  })), [])
  return <group position={[0.65, 0, 0.8]} userData={{ tree: true }} name="tree-garland">
    <mesh><tubeGeometry args={[curve, 180, 0.008, 4, false]} /><meshStandardMaterial color="#5d6448" /></mesh>
    {Array.from({ length: 48 }, (_, i) => <Glow key={i} position={curve.getPoint(i / 47).toArray()} radius={0.045} />)}
  </group>
}

const auroraFragment = `varying vec2 vUv; uniform float strength;
void main() {
  float angle = vUv.x * 6.2831853;
  float center = 0.5 + 0.12 * sin(angle * 3.0) + 0.045 * sin(angle * 7.0);
  float band = exp(-pow((vUv.y - center) * 5.2, 2.0));
  float edge = smoothstep(0.0, 0.2, vUv.y) * smoothstep(0.0, 0.2, 1.0 - vUv.y);
  float curtain = 0.6 + 0.4 * pow(0.5 + 0.5 * sin(angle * 24.0 + vUv.y * 3.0), 2.0);
  vec3 color = mix(vec3(0.28, 0.8, 0.65), vec3(0.48, 0.37, 0.78), 0.5 + 0.5 * sin(angle * 2.0));
  gl_FragColor = vec4(color, band * edge * curtain * strength);
}`
function Aurora() {
  const uniforms = useMemo(() => ({ strength: { value: 0 } }), [])
  return <mesh position={[0, 4.7, 0]} name="northern-lights" userData={{ aurora: true }}>
    <cylinderGeometry args={[8, 8, 2.7, 96, 1, true]} />
    <shaderMaterial uniforms={uniforms} vertexShader={softVertex} fragmentShader={auroraFragment} transparent side={DoubleSide} depthWrite={false} blending={AdditiveBlending} />
  </mesh>
}

const islandPositions: Point[] = [[-5.3, 0.9, -2.8], [5.4, 1.3, -2.5], [-0.5, 1.7, -5.7]]
function FloatingIsland({ index }: { index: number }) {
  const cable = useMemo(() => new CatmullRomCurve3(Array.from({ length: 72 }, (_, i) => {
    const t = i / 71, y = 0.32 + t * 1.08, angle = t * Math.PI * 5
    let r = 0
    for (let level = 0; level < 3; level++) {
      const bottom = 0.1 + level * 0.33
      if (y >= bottom && y <= bottom + 0.8) r = Math.max(r, (0.58 - level * 0.14) * (1 - (y - bottom) / 0.8))
    }
    return new Vector3(Math.cos(angle) * (r + 0.02), y, Math.sin(angle) * (r + 0.02))
  })), [])
  return <group name={`floating-island-${index}`} userData={{ islandIndex: index }}>
    <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.4, 0]}><coneGeometry args={[0.85, 0.8, 7]} /><meshStandardMaterial color="#516782" flatShading /></mesh>
    <mesh><cylinderGeometry args={[0.86, 0.82, 0.15, 7]} /><meshStandardMaterial color="#e4f0ff" /></mesh>
    {[0, 1, 2].map(level => <mesh key={level} position={[0, 0.5 + level * 0.33, 0]}><coneGeometry args={[0.58 - level * 0.14, 0.8, 7]} /><meshStandardMaterial color="#86c5bd" emissive="#49bfb0" emissiveIntensity={0.45} /></mesh>)}
    <mesh><tubeGeometry args={[cable, 72, 0.006, 4, false]} /><meshStandardMaterial color="#5d6448" /></mesh>
    {Array.from({ length: 12 }, (_, i) => <Glow key={i} position={cable.getPoint(i / 11).toArray()} radius={0.032} />)}
  </group>
}
export function TownCelebration({ celebration }: { celebration: CelebrationSource }) {
  const root = useRef<Group>(null)
  const star = useMemo(() => {
    const shape = new Shape()
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.18 : 0.44
      if (!i) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    shape.closePath(); return shape
  }, [])
  const source = celebration.current.source
  // Пятна идут от фонаря вдоль дорожки, через площадь и к домам/ёлке.
  const pools: Point[] = [[source[0], 0.082, source[2]], [-0.35, 0.082, 2.5], [-0.1, 0.082, 2.2], [-0.1, 0.082, 1.7], [-0.1, 0.082, 1.2], [-0.6, 0.082, 0.8], [-1.25, 0.082, 0.65], [-1.3, 0.082, 0.2], [-1.3, 0.082, -0.35], [-1.3, 0.082, -0.85], [0.35, 0.082, 0.8]]
  useFrame(() => {
    const group = root.current, v = celebration.current
    if (!group) return
    group.visible = v.active
    group.userData = { wave: v.wave, decorations: v.decorations, star: v.star, islands: v.islands }
    if (!v.active) return
    group.traverse(object => {
      const data = object.userData
      if (typeof data.waveThreshold === 'number' && object instanceof Mesh) {
        const level = Math.max(0, Math.min(1, (v.wave - data.waveThreshold) * 5))
        object.visible = level > 0
        const pulse = Math.max(0, 1 - Math.abs(v.wave - data.waveThreshold - 0.12) * 4)
        ;(object.material as ShaderMaterial).uniforms.strength.value = level * (0.18 + pulse * 0.65)
      }
      if (data.decoration) {
        object.visible = v.decorations > 0
        // Фиксированные крепления: затухает материал, а не позиция всей группы.
        object.traverse(child => {
          if (!(child instanceof Mesh)) return
          const materials = Array.isArray(child.material) ? child.material : [child.material]
          for (const material of materials) {
            material.transparent = true; material.opacity = v.decorations
          }
        })
      }
      if (data.aurora && object instanceof Mesh) (object.material as ShaderMaterial).uniforms.strength.value = v.decorations * 0.25
      if (data.tree) object.scale.set(1 + v.decorations * 0.12, 1 + v.decorations * 0.08, 1 + v.decorations * 0.12)
      if (data.star) { object.visible = v.star > 0; object.scale.setScalar(v.star * (1 + 0.25 * Math.sin(v.star * Math.PI))) }
      if (typeof data.islandIndex === 'number') {
        const p = islandPositions[data.islandIndex], t = v.islands
        object.visible = t > 0; object.position.set(p[0] * (0.62 + 0.38 * t), p[1] * t - (1 - t), p[2] * (0.62 + 0.38 * t)); object.scale.setScalar(0.3 + 0.7 * t)
      }
      if (data.snow !== undefined) {
        const i = data.snow, time = v.reduced ? 9.2 : Math.max(0, v.elapsed - 2800) / 1000
        object.position.set(Math.cos(i * 2.4 + time * 0.15) * (4.4 + i % 3 * 0.35), 1.4 + i % 5 * 0.55 + Math.sin(time + i) * 0.12, Math.sin(i * 2.4 + time * 0.15) * (4.4 + i % 3 * 0.35))
      }
    })
  })
  return <group ref={root} name="town-celebration" visible={false}>
    {pools.map((position, i) => <SurfaceGlow key={i} position={position} radius={i === 5 ? 1.05 : 0.44} threshold={i / pools.length * 0.65} />)}
    {houses.map((house, i) => <SurfaceGlow key={house.id} position={[house.position[0], house.height * 0.53, house.position[2] + 0.692]} radius={0.72} threshold={0.5 + i * 0.1} facade />)}
    <group userData={{ decoration: true }}>
      {houses.map(house => <group key={house.id} position={house.position}>
        {[-1, 1].map(side => [-0.4, 0.4].map(x => <mesh key={`${side}-${x}`} position={[x, house.height * 0.7, side * 0.68]}><boxGeometry args={[0.25, 0.28, 0.025]} /><meshStandardMaterial color="#ffda8b" emissive="#ffb958" emissiveIntensity={0.9} /></mesh>))}
        <Garland from={[-0.79, house.height - 0.015, 0.82]} to={[0.79, house.height - 0.015, 0.82]} sag={0.12} count={12} />
        <Garland from={[-0.79, house.height - 0.015, -0.82]} to={[0.79, house.height - 0.015, -0.82]} sag={0.12} count={12} />
      </group>)}
      <Garland from={[-1.61, 1.135, 0.18]} to={[0.61, 1.335, 1.38]} sag={0.28} count={18} />
      <Garland from={[-0.81, 1.635, -0.68]} to={[2.19, 1.335, 1.38]} sag={0.3} count={20} />
      <TreeGarland />
    </group>
    <Aurora />
    <group position={[0.65, 3.25, 0.8]} userData={{ star: true }} name="finale-star">
      {[0, Math.PI / 2].map(angle => <mesh key={angle} rotation={[0, angle, 0]}><shapeGeometry args={[star]} /><meshStandardMaterial side={DoubleSide} color="#fff4bf" emissive="#ffcf65" emissiveIntensity={2.2} /></mesh>)}
    </group>
    {[0, 1, 2].map(i => <FloatingIsland key={i} index={i} />)}
    {Array.from({ length: 24 }, (_, i) => <group key={i} userData={{ snow: i }}><Glow position={[0, 0, 0]} radius={0.025 + i % 3 * 0.008} color="#c6e7ff" /></group>)}
  </group>
}
