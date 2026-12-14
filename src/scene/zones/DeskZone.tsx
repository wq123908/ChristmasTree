import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { SPOTS } from '../../data/spots'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useSceneStore } from '../../store/useSceneStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { getGlowTexture } from '../assets'
import { galaxyMorph } from '../galaxyState'
import { InteractiveSpot } from '../InteractiveSpot'
import { getMaterials } from '../materials'
import { WBox } from '../WBox'
import { foldedLetter, lampShade, writingDesk } from './windowJoinery'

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
  const pieces = useMemo(writingDesk, [])
  const pleats = useMemo(lampShade, [])
  const envelope = useMemo(foldedLetter, [])
  const warmColor = useMemo(() => new THREE.Color('#ffcf8a'), [])
  const dimColor = useMemo(() => new THREE.Color('#ff9a55'), [])

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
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
    window.setTimeout(() => {
      if (!useInteractionStore.getState().modal && !useSceneStore.getState().isGalaxyMode) openModal({ type: 'letter' })
      else if (seal.current) {
        meltStart.current = -1
        seal.current.visible = true
        seal.current.scale.setScalar(1)
        sealMaterial.opacity = 1
      }
    }, 1150)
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
      {pieces.map(({ geometry, material }) => (
        <mesh key={material.uuid} geometry={geometry} material={material}
          receiveShadow={!material.transparent} castShadow={!material.transparent} />
      ))}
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
          <mesh position={[0, 0.4, 0]} geometry={pleats} material={shade} />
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
            shadow-autoUpdate={false}
            shadow-needsUpdate
            shadow-mapSize={[768, 768]}
            shadow-bias={-0.0015}
          />
          <primitive object={lampTarget} position={[0.34, -0.06, 0.14]} />
        </group>
      </InteractiveSpot>

      {/* 火漆印信封：火漆化开后展开告白长信 */}
      <InteractiveSpot
        spot={SPOTS.envelope}
        onTrigger={openLetter}
        hit={{ position: [-2.48, 0.78, -3.1], size: [0.32, 0.08, 0.24] }}
      >
        <group position={[-2.48, 0.76, -3.1]} rotation={[0, -0.25, 0]}>
          <WBox size={[0.21, 0.006, 0.14]} position={[0, 0.004, 0]} material={m.paper} cast />
          <mesh position={[0,0.0075,0]} rotation-x={-Math.PI/2}>
            <planeGeometry args={[0.21,0.14]} />
            <meshStandardMaterial map={envelope} roughness={0.8} />
          </mesh>
          <mesh ref={seal} position={[0, 0.012, 0]} material={sealMaterial}>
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
          <pointLight position={[0, 0.16, 0]} color="#ffb061" intensity={candleLit ? 0.7 : 0} distance={2.6} decay={2} />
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
            </>
          )}
          {smoke && (
            <Sparkles count={14} scale={[0.06, 0.34, 0.06]} position={[0, 0.26, 0]} size={1.6} speed={0.5} opacity={0.45} color="#d8d2cc" raycast={() => null} />
          )}
        </group>
      </InteractiveSpot>

    </group>
  )
}
