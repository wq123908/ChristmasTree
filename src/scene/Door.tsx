import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Sparkles, useCursor } from '@react-three/drei'
import * as THREE from 'three'
import { useSceneStore } from '../store/useSceneStore'
import { getGlowTexture } from './assets'
import { interactiveObjects } from './gestureBridge'
import { DOOR } from './layout'
import { getMaterials } from './materials'
import { WBox } from './WBox'

const AJAR = 0.2
const OPEN = 1.9
const DURATION = 2.4

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** 归家木门：松枝花环、黄铜门把手、门缝暖光；点击门把手或门板即可推开 */
export function Door() {
  const m = getMaterials()
  const glow = getGlowTexture()
  const phase = useSceneStore((s) => s.phase)
  const doorOpen = useSceneStore((s) => s.doorOpen)
  const openDoor = useSceneStore((s) => s.openDoor)
  const [hover, setHover] = useState(false)
  useCursor(hover && phase === 'porch', 'pointer', 'auto')

  const pivot = useRef<THREE.Group>(null)

  useEffect(() => {
    const group = pivot.current
    if (!group) return
    interactiveObjects.add(group)
    return () => {
      interactiveObjects.delete(group)
    }
  }, [])
  const progress = useRef(0)
  const gapGlow = useRef<THREE.MeshBasicMaterial>(null)
  const doorGlow = useRef<THREE.MeshBasicMaterial>(null)
  const floorGlow = useRef<THREE.MeshBasicMaterial>(null)

  const handleMaterial = useMemo(() => {
    const mat = m.brass.clone()
    mat.emissive = new THREE.Color('#ffc978')
    mat.emissiveIntensity = 0
    return mat
  }, [m])
  const berryMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#c2281f', roughness: 0.3, emissive: '#5a0d08', emissiveIntensity: 0.5 }),
    [],
  )
  const glowColor = useMemo(() => new THREE.Color('#ffb25e'), [])

  useFrame((_, delta) => {
    const target = doorOpen ? 1 : 0
    if (progress.current !== target) {
      const step = delta / DURATION
      progress.current = target > progress.current
        ? Math.min(1, progress.current + step)
        : Math.max(0, progress.current - step)
    }
    const eased = easeInOutCubic(progress.current)
    if (pivot.current) pivot.current.rotation.y = AJAR + (OPEN - AJAR) * eased
    if (gapGlow.current) gapGlow.current.opacity = 0.62 * (1 - eased)
    if (doorGlow.current) doorGlow.current.opacity = 0.42 * eased
    if (floorGlow.current) floorGlow.current.opacity = 0.5 - 0.2 * eased
    handleMaterial.emissiveIntensity += ((hover && phase === 'porch' ? 1.6 : 0) - handleMaterial.emissiveIntensity) * Math.min(1, delta * 8)
  })

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta <= 6) openDoor()
  }
  const interactive = phase === 'porch'

  const berries = useMemo(
    () => Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + 0.3
      return [Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.055] as [number, number, number]
    }),
    [],
  )

  return (
    <group>
      <group
        ref={pivot}
        userData={{ gestureAction: 'door' }}
        position={[DOOR.hingeX, 0, DOOR.z + 0.06]}
        onPointerOver={(e) => {
          e.stopPropagation()
          if (interactive) setHover(true)
        }}
        onPointerOut={() => setHover(false)}
        onClick={handleClick}
      >
        {/* 门板与凸起的镶板 */}
        <WBox size={[1.0, 2.13, 0.05]} position={[0.5, 1.065, 0]} material={m.doorWood} cast />
        <WBox size={[0.72, 0.72, 0.066]} position={[0.5, 0.52, 0]} material={m.doorPanel} />
        <WBox size={[0.72, 0.92, 0.066]} position={[0.5, 1.5, 0]} material={m.doorPanel} />

        {/* 合页 */}
        {[0.28, 1.06, 1.86].map((y) => (
          <mesh key={y} position={[0.0, y, 0.03]} material={handleMaterial}>
            <cylinderGeometry args={[0.012, 0.012, 0.1, 10]} />
          </mesh>
        ))}

        {/* 门把手（内外两侧） */}
        {[0.045, -0.045].map((z) => (
          <group key={z} position={[0.9, 1.02, z]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={handleMaterial}>
              <cylinderGeometry args={[0.034, 0.034, 0.014, 20]} />
            </mesh>
            <mesh position={[0, 0, z > 0 ? 0.022 : -0.022]} rotation={[Math.PI / 2, 0, 0]} material={handleMaterial}>
              <cylinderGeometry args={[0.011, 0.011, 0.04, 12]} />
            </mesh>
            <mesh position={[-0.05, 0, z > 0 ? 0.042 : -0.042]} rotation={[0, 0, Math.PI / 2]} material={handleMaterial}>
              <cylinderGeometry args={[0.011, 0.011, 0.14, 12]} />
            </mesh>
          </group>
        ))}

        {/* 冬日松枝花环 */}
        <group position={[0.5, 1.58, 0.045]}>
          <mesh material={m.pine} castShadow>
            <torusGeometry args={[0.19, 0.055, 12, 28]} />
          </mesh>
          {berries.map((p, i) => (
            <mesh key={i} position={p} material={berryMaterial}>
              <sphereGeometry args={[0.017, 10, 10]} />
            </mesh>
          ))}
          <WBox size={[0.07, 0.045, 0.03]} position={[-0.035, -0.2, 0.06]} material={m.knitRed} />
          <WBox size={[0.07, 0.045, 0.03]} position={[0.035, -0.2, 0.06]} material={m.knitRed} />
        </group>
      </group>

      {/* 门缝渗出的暖光与地面光斑 */}
      <mesh position={[0.36, 1.08, DOOR.z + 0.1]} renderOrder={3}>
        <planeGeometry args={[0.62, 2.3]} />
        <meshBasicMaterial ref={gapGlow} map={glow} color={glowColor} transparent opacity={0.62} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.1, DOOR.z + 0.02]} renderOrder={3}>
        <planeGeometry args={[1.5, 2.5]} />
        <meshBasicMaterial ref={doorGlow} map={glow} color={glowColor} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh position={[0.4, 0.022, DOOR.z + 0.75]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <planeGeometry args={[1.3, 1.7]} />
        <meshBasicMaterial ref={floorGlow} map={glow} color={glowColor} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <Sparkles count={16} scale={[0.5, 1.9, 0.5]} position={[0.42, 1.1, DOOR.z + 0.28]} size={1.7} speed={0.35} opacity={0.8} color="#ffcf8a" />
    </group>
  )
}
