import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { SPOTS } from '../../data/spots'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { getGlowTexture } from '../assets'
import { galaxyMorph } from '../galaxyState'
import { InteractiveSpot } from '../InteractiveSpot'
import { getMaterials } from '../materials'
import { WBox, WBoxFromTo } from '../WBox'

/** 左后窗边书桌区：暖光台灯、纪念日记本、火漆信封、香薰蜡烛 */
export function DeskZone() {
  const m = getMaterials()
  const glow = getGlowTexture()
  const openModal = useInteractionStore((s) => s.openModal)
  const showToast = useInteractionStore((s) => s.showToast)
  const modal = useInteractionStore((s) => s.modal)
  const lampDim = useAmbienceStore((s) => s.lampDim)
  const toggleLamp = useAmbienceStore((s) => s.toggleLamp)
  const candleLit = useAmbienceStore((s) => s.candleLit)
  const toggleCandle = useAmbienceStore((s) => s.toggleCandle)

  const [smoke, setSmoke] = useState(false)
  const seal = useRef<THREE.Mesh>(null)
  const meltStart = useRef(-1)
  const clockTime = useRef(0)
  const lampLight = useRef<THREE.SpotLight>(null)
  const lampTarget = useMemo(() => new THREE.Object3D(), [])

  const shade = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f3e2c0',
        emissive: '#ffae55',
        emissiveIntensity: 1.1,
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
    [],
  )
  const bulb = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.8, 0.9) }), [])
  const wax = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#f6ecd6', roughness: 0.6, emissive: '#ff9a3c', emissiveIntensity: 0.3 }),
    [],
  )
  const sealMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#a81f24', roughness: 0.35, transparent: true }),
    [],
  )
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3f6b4a', roughness: 0.8 }), [])
  const warmColor = useMemo(() => new THREE.Color('#ffcf8a'), [])
  const dimColor = useMemo(() => new THREE.Color('#ff9a55'), [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    clockTime.current = t
    // 台灯：阅读暖光 / 浪漫微醺暗光之间平滑过渡
    const k = 1 - Math.exp(-3 * Math.min(delta, 0.05))
    if (lampLight.current) {
      lampLight.current.intensity += ((lampDim ? 1.1 : 2.8) * (1 - 0.9 * galaxyMorph.value) - lampLight.current.intensity) * k
      lampLight.current.color.lerp(lampDim ? dimColor : warmColor, k)
    }
    shade.emissiveIntensity += ((lampDim ? 0.55 : 1.1) - shade.emissiveIntensity) * k
    if (meltStart.current < 0 || !seal.current) return
    const m = Math.min(1, (t - meltStart.current) / 1.1)
    const s = 1 + m * 0.9
    seal.current.scale.set(s, 1 - m * 0.55, s)
    sealMaterial.opacity = 1 - m
    if (m >= 1) {
      seal.current.visible = false
      meltStart.current = -1
    }
  })

  // 信读完合上后，火漆印恢复原状，方便再看一次
  useEffect(() => {
    if (modal === null && seal.current) {
      seal.current.visible = true
      seal.current.scale.set(1, 1, 1)
      sealMaterial.opacity = 1
    }
  }, [modal, sealMaterial])

  const openLetter = () => {
    if (seal.current?.visible) meltStart.current = clockTime.current
    window.setTimeout(() => openModal({ type: 'letter' }), 1150)
  }

  const handleCandle = () => {
    const next = !candleLit
    toggleCandle()
    if (!next) {
      setSmoke(true)
      window.setTimeout(() => setSmoke(false), 2600)
    }
    showToast(next ? '蜡烛点亮了' : '蜡烛吹灭了')
  }

  return (
    <group>
      {/* 书桌 */}
      <WBoxFromTo from={[-3.65, 0.72, -3.42]} to={[-2.15, 0.76, -2.78]} material={m.wood} cast />
      {[
        [-3.6, -3.37],
        [-2.2, -3.37],
        [-3.6, -2.83],
        [-2.2, -2.83],
      ].map(([x, z], i) => (
        <WBox key={i} size={[0.05, 0.72, 0.05]} position={[x, 0.36, z]} material={m.woodDark} cast />
      ))}
      <WBox size={[0.5, 0.13, 0.02]} position={[-2.5, 0.64, -2.775]} material={m.woodLight} />
      <mesh position={[-2.5, 0.64, -2.755]} rotation={[Math.PI / 2, 0, 0]} material={m.brass}>
        <cylinderGeometry args={[0.012, 0.012, 0.02, 12]} />
      </mesh>

      {/* 椅子 */}
      <group position={[-2.9, 0, -2.35]}>
        <WBox size={[0.44, 0.04, 0.44]} position={[0, 0.45, 0]} material={m.wood} cast />
        <RoundedBox args={[0.4, 0.05, 0.4]} radius={0.02} smoothness={3} position={[0, 0.495, 0]} material={m.knitCream} castShadow />
        <WBox size={[0.44, 0.46, 0.04]} position={[0, 0.74, 0.21]} material={m.wood} cast />
        {[
          [-0.19, -0.19],
          [0.19, -0.19],
          [-0.19, 0.19],
          [0.19, 0.19],
        ].map(([x, z], i) => (
          <WBox key={i} size={[0.04, 0.45, 0.04]} position={[x, 0.225, z]} material={m.woodDark} cast />
        ))}
      </group>

      {/* 暖光台灯：可切换阅读暖光 / 浪漫微醺暗光 */}
      <InteractiveSpot
        spot={SPOTS.lamp}
        onTrigger={() => {
          toggleLamp()
          showToast(lampDim ? '台灯：阅读暖光' : '台灯：浪漫微醺暗光')
        }}
        hit={{ position: [-3.38, 1.0, -3.2], size: [0.32, 0.56, 0.32] }}
      >
        <group position={[-3.38, 0.76, -3.2]}>
          <mesh position={[0, 0.012, 0]} material={m.brass}>
            <cylinderGeometry args={[0.075, 0.085, 0.024, 24]} />
          </mesh>
          <mesh position={[0, 0.19, 0]} material={m.brass}>
            <cylinderGeometry args={[0.008, 0.008, 0.36, 10]} />
          </mesh>
          <mesh position={[0, 0.4, 0]} material={shade} castShadow>
            <cylinderGeometry args={[0.07, 0.14, 0.17, 28, 1, true]} />
          </mesh>
          <mesh position={[0, 0.37, 0]} material={bulb}>
            <sphereGeometry args={[0.03, 12, 12]} />
          </mesh>
          {/* 锥形暖黄阅读光斑：只照亮桌面与周围一圈 */}
          <spotLight
            ref={lampLight}
            position={[0.02, 0.34, 0.06]}
            target={lampTarget}
            angle={0.8}
            penumbra={0.9}
            intensity={2.8}
            distance={4.5}
            decay={2}
            color="#ffcf8a"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0015}
          />
          <primitive object={lampTarget} position={[0.34, -0.06, 0.14]} />
        </group>
      </InteractiveSpot>

      {/* 摊开的纪念日记本与笔 */}
      <group position={[-2.92, 0.76, -3.06]} rotation={[0, 0.12, 0]}>
        <WBox size={[0.21, 0.012, 0.28]} position={[-0.108, 0.008, 0]} rotation={[0, 0, -0.04]} material={m.paper} cast />
        <WBox size={[0.21, 0.012, 0.28]} position={[0.108, 0.008, 0]} rotation={[0, 0, 0.04]} material={m.paper} cast />
        <mesh position={[0.12, 0.02, 0.02]} rotation={[Math.PI / 2, 0, 0.5]} material={m.brass}>
          <cylinderGeometry args={[0.005, 0.005, 0.14, 8]} />
        </mesh>
      </group>

      {/* 火漆印信封：火漆化开后展开告白长信 */}
      <InteractiveSpot
        spot={SPOTS.envelope}
        onTrigger={openLetter}
        hit={{ position: [-2.48, 0.78, -3.1], size: [0.32, 0.08, 0.24] }}
      >
        <group position={[-2.48, 0.76, -3.1]} rotation={[0, -0.25, 0]}>
          <WBox size={[0.21, 0.006, 0.14]} position={[0, 0.004, 0]} material={m.paper} cast />
          <mesh ref={seal} position={[0, 0.01, 0]} material={sealMaterial}>
            <cylinderGeometry args={[0.022, 0.022, 0.008, 20]} />
          </mesh>
        </group>
      </InteractiveSpot>

      {/* 香薰蜡烛：可点燃 / 吹灭 */}
      <InteractiveSpot
        spot={SPOTS.candle}
        onTrigger={handleCandle}
        hit={{ position: [-3.02, 0.84, -3.3], size: [0.16, 0.2, 0.16] }}
      >
        <group position={[-3.02, 0.76, -3.3]}>
          <mesh position={[0, 0.04, 0]} material={wax}>
            <cylinderGeometry args={[0.035, 0.035, 0.08, 18]} />
          </mesh>
          {candleLit && (
            <>
              <mesh position={[0, 0.1, 0]} material={bulb}>
                <coneGeometry args={[0.008, 0.032, 8]} />
              </mesh>
              <sprite position={[0, 0.11, 0]} scale={[0.26, 0.26, 1]}>
                <spriteMaterial map={glow} color="#ffb866" opacity={0.55} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
              </sprite>
              <pointLight position={[0, 0.16, 0]} color="#ffb061" intensity={0.7} distance={2.6} decay={2} />
            </>
          )}
          {smoke && (
            <Sparkles count={14} scale={[0.06, 0.34, 0.06]} position={[0, 0.26, 0]} size={1.6} speed={0.5} opacity={0.45} color="#d8d2cc" raycast={() => null} />
          )}
        </group>
      </InteractiveSpot>

      {/* 小绿植 */}
      <group position={[-2.28, 0.76, -3.28]}>
        <mesh position={[0, 0.04, 0]} material={m.ceramic} castShadow>
          <cylinderGeometry args={[0.05, 0.04, 0.08, 18]} />
        </mesh>
        {[
          [0, 0.13, 0, 0.06],
          [0.04, 0.11, 0.02, 0.045],
          [-0.04, 0.115, -0.02, 0.045],
          [0.01, 0.17, -0.02, 0.04],
        ].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} material={leaf}>
            <sphereGeometry args={[r, 12, 10]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
