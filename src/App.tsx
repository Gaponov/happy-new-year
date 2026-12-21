import { Canvas, useThree } from '@react-three/fiber'
import { OrthographicCamera } from '@react-three/drei'

function Fir({ x, z, size = 1 }: { x: number; z: number; size?: number }) {
  return <group position={[x, 0.3, z]} scale={size}>
    <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.09, 0.12, 0.6, 8]} /><meshStandardMaterial color="#70566a" /></mesh>
    {[0, 1, 2].map(level => <group key={level} position={[0, 0.65 + level * 0.4, 0]}>
      <mesh><coneGeometry args={[0.65 - level * 0.16, 0.95, 7]} /><meshStandardMaterial color="#35576a" roughness={1} /></mesh>
      <mesh position={[0, 0.13, 0]}><coneGeometry args={[0.55 - level * 0.16, 0.75, 7]} /><meshStandardMaterial color="#d9e7f2" roughness={1} /></mesh>
    </group>)}
  </group>
}

function Scene() {
  const { width, height } = useThree(state => state.size)
  return <>
    <OrthographicCamera makeDefault position={[7, 6, 8]} zoom={Math.min(width / 9, height / 7)} near={0.1} far={100} onUpdate={camera => camera.lookAt(0, 0, 0)} />
    <ambientLight intensity={0.7} color="#9ebbf8" />
    <directionalLight position={[-3, 7, 4]} intensity={3} color="#d5e5ff" />
    <directionalLight position={[4, 2, -4]} intensity={2} color="#7597de" />
    <group position={[0, -0.5, 0]}>
      <mesh position={[0, -0.55, 0]}><cylinderGeometry args={[3, 1.8, 1.5, 9]} /><meshStandardMaterial color="#3d526c" flatShading /></mesh>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[3.04, 3.1, 0.3, 9]} /><meshStandardMaterial color="#d9e7f2" roughness={1} flatShading /></mesh>
      <Fir x={-1.6} z={0.2} size={0.9} /><Fir x={0.4} z={-1.1} size={1.2} /><Fir x={1.6} z={0.2} size={0.65} />
      <mesh position={[-0.2, 0.55, 0.8]}><sphereGeometry args={[0.22, 16, 12]} /><meshStandardMaterial color="#ffe2a0" emissive="#ffaf44" emissiveIntensity={2} /></mesh>
      <pointLight position={[-0.2, 0.8, 0.8]} color="#ffb855" intensity={3} distance={3} />
    </group>
  </>
}

export function App() {
  return <main>
    <header><img src={`${import.meta.env.BASE_URL}snowflake.svg`} alt="" width="28" height="28" /><span>Зимняя открытка</span></header>
    <section className="intro"><p>Там, где начинается волшебство</p><h1>Оживи зимний город</h1><p className="description">Пока мир спит в лунном свете.</p></section>
    <div className="scene" role="img" aria-label="Заснеженный игрушечный остров с елями и тёплым огоньком">
      <Canvas frameloop="demand" dpr={[1, 2]} fallback={<p>Для просмотра острова нужен браузер с поддержкой WebGL.</p>}><Scene /></Canvas>
    </div>
    <footer>Первый снег · Основа будущего города</footer>
  </main>
}
