import { useEffect, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SPOT_LIST } from '../data/spots'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'
import { isDestination } from '../data/voyages'
import { galaxyMorph } from './galaxyState'

const FOG_COLOR = '#03050d'
const FOG_PEAK = 0.58
const HIDE_AT = 0.71

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** 星河展开时藏起房间交互点，主星仍可点 */
export function GalaxySpotGate() {
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)

  useEffect(() => {
    const { setSpotHidden } = useInteractionStore.getState()
    for (const spot of SPOT_LIST) {
      if (spot.hero) continue
      setSpotHidden(spot.id, isGalaxyMode)
    }
  }, [isGalaxyMode])

  return null
}

/** 房间渐隐后再停止绘制，保留一小段天幕全覆盖时间。 */
export function HomeFadeGroup({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const fog = useRef<THREE.FogExp2>(null)

  useFrame(() => {
    const morph = galaxyMorph.value
    const swallowing = smoothstep(0.25, HIDE_AT, morph)
    const released = smoothstep(HIDE_AT, 1, morph)
    const density = morph > HIDE_AT ? (1 - released) * FOG_PEAK : swallowing * FOG_PEAK
    if (fog.current) fog.current.density = density
    if (group.current) group.current.visible = morph <= HIDE_AT && !isDestination(useSceneStore.getState().phase)
  })

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={[FOG_COLOR, 0]} />
      <group ref={group}>{children}</group>
    </>
  )
}
