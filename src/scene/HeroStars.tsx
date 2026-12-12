import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HEART_CENTER, heartPoint, HERO_STARS, WHISPER_STARS, type HeroStar } from '../data/galaxyStars'
import { memories } from '../data/memories'
import { HERO_SPOTS } from '../data/spots'
import { useGalaxyStore } from '../store/useGalaxyStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { getGlowTexture, getStarburstTexture } from './assets'
import { galaxyMorph } from './galaxyState'
import { InteractiveSpot } from './InteractiveSpot'

const KIND_COLOR = { memory: '#f3d2a2', whisper: '#f0c4b0', heart: '#fff4e6' } as const
const GOLD_LINE = new THREE.Color(1.7, 1.38, 0.9)
const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

function HeroStar({
  star,
  index,
  register,
}: {
  star: HeroStar
  index: number
  register: (group: THREE.Group | null) => void
}) {
  const group = useRef<THREE.Group>(null)
  const ringA = useRef<THREE.Mesh>(null)
  const burst = useRef<THREE.SpriteMaterial>(null)
  const halo = useRef<THREE.SpriteMaterial>(null)
  const ringMaterial = useRef<THREE.MeshBasicMaterial>(null)
  const heart = useRef(0)
  const hovered = useInteractionStore((s) => s.hoveredId === star.id || s.focusedId === star.id)

  const openModal = useInteractionStore((s) => s.openModal)
  const openMemoryStar = useGalaxyStore((s) => s.openMemoryStar)
  const lightWhisper = useGalaxyStore((s) => s.lightWhisper)
  const finale = useGalaxyStore((s) => s.finaleActive)
  const lit = useGalaxyStore((s) =>
    star.kind === 'memory'
      ? s.openedMemories.includes(star.id)
      : star.kind === 'whisper'
        ? s.litWhispers.includes(star.id)
        : s.heartLit,
  )

  const glow = getGlowTexture()
  const starburst = getStarburstTexture()
  const base = useMemo(() => new THREE.Vector3(...star.position), [star])
  const target = useMemo(
    () => new THREE.Vector3(...(star.kind === 'heart' ? HEART_CENTER : heartPoint(index, HERO_STARS.length - 1))),
    [star, index],
  )
  const color = KIND_COLOR[star.kind]

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()
    const appear = smooth(0.62, 0.92, galaxyMorph.value)
    heart.current += ((finale ? 1 : 0) - heart.current) * (1 - Math.exp(-2.2 * dt))
    const starGroup = group.current
    if (!starGroup) return
    starGroup.visible = appear > 0.01
    starGroup.position.lerpVectors(base, target, heart.current)
    const scale = appear * (star.kind === 'heart' ? 1.05 : 0.78) * (lit ? 1.08 : 1) * (1 + 0.03 * Math.sin(t * 1.4 + index))
    starGroup.scale.setScalar(Math.max(scale, 0.0001))
    if (ringA.current) ringA.current.rotation.z += dt * 0.12
    const pulse = 0.92 + 0.08 * Math.sin(t * 1.5 + index)
    if (burst.current) burst.current.opacity = appear * (lit ? 0.9 : 0.68) * pulse
    if (halo.current) halo.current.opacity = appear * (lit ? 0.58 : 0.34) * (0.94 + 0.06 * Math.sin(t * 1.1 + index * 2))
    if (ringMaterial.current) ringMaterial.current.opacity = appear * (lit || hovered ? 0.55 : 0.16)
  })

  const onTrigger = () => {
    if (star.kind === 'memory' && star.memoryId) {
      openMemoryStar(star.id)
      openModal({ type: 'photo', index: Math.max(0, memories.findIndex((m) => m.id === star.memoryId)) })
    } else if (star.kind === 'whisper') {
      lightWhisper(star.id)
      openModal({ type: 'whisper', id: star.id })
    } else {
      useGalaxyStore.getState().triggerFinale()
    }
  }

  return (
    <InteractiveSpot spot={HERO_SPOTS[star.id]} onTrigger={onTrigger} firefly={false} hidden={finale}>
      <group
        position={star.position}
        ref={(node) => {
          group.current = node
          register(node)
        }}
      >
        <sprite scale={[0.5, 0.5, 1]} renderOrder={7}>
          <spriteMaterial ref={burst} map={starburst} color={color} opacity={0} transparent fog={false} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <sprite scale={[0.22, 0.22, 1]} renderOrder={7}>
          <spriteMaterial ref={halo} map={glow} color={color} opacity={0} transparent fog={false} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <mesh ref={ringA} rotation={[1.2, 0.28, 0.15]}>
          <torusGeometry args={[0.11, 0.0034, 6, 72]} />
          <meshBasicMaterial ref={ringMaterial} color={GOLD_LINE} transparent fog={false} opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.18, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} fog={false} colorWrite={false} />
        </mesh>
      </group>
    </InteractiveSpot>
  )
}

/** 密语星轨（每颗点亮的密语星与星座之心之间的一道金色细线）与最终的金色爱心星座 */
function StarLines({ groups }: { groups: React.MutableRefObject<(THREE.Group | null)[]> }) {
  const trailMaterials = useRef<(THREE.LineBasicMaterial | null)[]>([])
  const heartMaterial = useRef<THREE.LineBasicMaterial>(null)
  const trailOpacities = useRef<number[]>(WHISPER_STARS.map(() => 0))
  const heart = useRef(0)

  const heartGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(20 * 2 * 3), 3))
    return geo
  }, [])
  const trailGeometries = useMemo(
    () =>
      WHISPER_STARS.map(() => {
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3))
        return geo
      }),
    [],
  )
  const heartIndex = HERO_STARS.length - 1
  const outlineCount = HERO_STARS.length - 1

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const appear = smooth(0.62, 0.92, galaxyMorph.value)
    const heartGroup = groups.current[heartIndex]
    const { litWhispers, finaleActive } = useGalaxyStore.getState()
    heart.current += ((finaleActive ? 1 : 0) - heart.current) * (1 - Math.exp(-2.2 * dt))

    WHISPER_STARS.forEach((star, i) => {
      const group = groups.current[HERO_STARS.indexOf(star)]
      const material = trailMaterials.current[i]
      if (!group || !heartGroup || !material) return
      const target = litWhispers.includes(star.id) ? 0.8 : 0
      trailOpacities.current[i] += (target - trailOpacities.current[i]) * (1 - Math.exp(-3 * dt))
      material.opacity = trailOpacities.current[i] * appear
      const attr = trailGeometries[i].attributes.position as THREE.BufferAttribute
      attr.setXYZ(0, group.position.x, group.position.y, group.position.z)
      attr.setXYZ(1, heartGroup.position.x, heartGroup.position.y, heartGroup.position.z)
      attr.needsUpdate = true
    })

    if (heartMaterial.current) {
      heartMaterial.current.opacity = heart.current * 0.9
      if (heart.current > 0.005) {
        const attr = heartGeometry.attributes.position as THREE.BufferAttribute
        let v = 0
        const set = (a: THREE.Vector3, b: THREE.Vector3) => {
          attr.setXYZ(v++, a.x, a.y, a.z)
          attr.setXYZ(v++, b.x, b.y, b.z)
        }
        for (let i = 0; i < outlineCount; i++) {
          const a = groups.current[i]?.position
          const b = groups.current[(i + 1) % outlineCount]?.position
          if (a && b) set(a, b)
          if (i % 2 === 0 && a && heartGroup) set(a, heartGroup.position)
        }
        attr.needsUpdate = true
      }
    }
  })

  return (
    <group>
      {WHISPER_STARS.map((star, i) => (
        <lineSegments key={star.id} geometry={trailGeometries[i]} frustumCulled={false} renderOrder={6}>
          <lineBasicMaterial
            ref={(mat) => {
              trailMaterials.current[i] = mat
            }}
            color={GOLD_LINE}
            transparent
            fog={false}
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
      ))}
      <lineSegments geometry={heartGeometry} frustumCulled={false} renderOrder={6}>
        <lineBasicMaterial ref={heartMaterial} color={GOLD_LINE} transparent fog={false} opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
    </group>
  )
}

/** 星河中的 11 颗可交互主星：6 颗回忆星、4 颗密语星与 1 颗星座之心 */
export function HeroStars() {
  const groups = useRef<(THREE.Group | null)[]>([])
  const finaleNonce = useGalaxyStore((s) => s.finaleNonce)

  useEffect(() => {
    if (finaleNonce === 0) return
    const timer = window.setTimeout(() => useGalaxyStore.getState().endFinale(), 5200)
    return () => window.clearTimeout(timer)
  }, [finaleNonce])

  return (
    <group>
      {HERO_STARS.map((star, index) => (
        <HeroStar
          key={star.id}
          star={star}
          index={index}
          register={(group) => {
            groups.current[index] = group
          }}
        />
      ))}
      <StarLines groups={groups} />
    </group>
  )
}
