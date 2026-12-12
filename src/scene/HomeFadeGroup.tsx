import { useEffect, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SPOT_LIST } from '../data/spots'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'
import { galaxyMorph } from './galaxyState'

const FOG_COLOR = '#03050d'
const FOG_PEAK = 0.42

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

/**
 * 用深空指数雾吞没房间，而不是改写材质透明度。
 * 0.25→0.78 雾变浓；超过 0.78 藏起房间并把雾退回 0。合回圣诞树时顺序相反。
 */
export function HomeFadeGroup({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const fog = useRef<THREE.FogExp2>(null)

  useFrame(() => {
    const morph = galaxyMorph.value
    const swallowing = smoothstep(0.25, 0.78, morph)
    const released = smoothstep(0.78, 1, morph)
    const density = morph > 0.78 ? (1 - released) * FOG_PEAK : swallowing * FOG_PEAK
    if (fog.current) fog.current.density = density
    if (group.current) group.current.visible = morph <= 0.78
  })

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={[FOG_COLOR, 0]} />
      <group ref={group}>{children}</group>
    </>
  )
}
