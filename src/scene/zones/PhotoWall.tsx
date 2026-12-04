import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { futureMemory, memories, wallMemories, type Memory } from '../../data/memories'
import { SPOTS } from '../../data/spots'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { flyAndOpen } from '../../systems/surprises'
import { getMemoryTexture, getUploadedTexture } from '../../textures/memoryTextures'
import { galaxyMorph } from '../galaxyState'
import { InteractiveSpot } from '../InteractiveSpot'
import { ROOM } from '../layout'
import { getMaterials } from '../materials'
import { StringLights } from '../StringLights'
import { WBox } from '../WBox'

type FrameSpec = {
  z: number
  y: number
  w: number
  h: number
  frame: 'wood' | 'gold' | 'light'
  tilt: number
}

const WALL_X = -ROOM.halfX + 0.02

const LAYOUT: FrameSpec[] = [
  { z: -1.22, y: 1.96, w: 0.46, h: 0.36, frame: 'wood', tilt: -0.02 },
  { z: -0.64, y: 1.7, w: 0.34, h: 0.44, frame: 'gold', tilt: 0.03 },
  { z: -0.04, y: 2.0, w: 0.52, h: 0.4, frame: 'wood', tilt: 0.015 },
  { z: 0.52, y: 1.66, w: 0.36, h: 0.36, frame: 'gold', tilt: -0.03 },
  { z: 1.06, y: 1.98, w: 0.44, h: 0.34, frame: 'wood', tilt: 0.02 },
  { z: 1.5, y: 1.6, w: 0.32, h: 0.4, frame: 'gold', tilt: -0.015 },
]

const FUTURE_LAYOUT: FrameSpec = { z: 0.14, y: 1.22, w: 0.44, h: 0.32, frame: 'light', tilt: 0.01 }

function WashLight() {
  const light = useRef<THREE.PointLight>(null)
  useFrame(() => {
    if (light.current) light.current.intensity = 1.5 * (1 - 0.8 * galaxyMorph.value)
  })
  return <pointLight ref={light} position={[WALL_X + 0.95, 2.75, 0.1]} color="#ffc98c" intensity={1.5} distance={5.5} decay={2} />
}

function Frame({
  spec,
  texture,
  material,
  onPick,
}: {
  spec: FrameSpec
  texture: THREE.Texture
  material: THREE.Material
  onPick?: () => void
}) {
  return (
    <group position={[WALL_X, spec.y, spec.z]} rotation={[0, Math.PI / 2, 0]}>
      <group
        rotation={[0, 0, spec.tilt]}
        onClick={(e) => {
          if (!onPick) return
          e.stopPropagation()
          if (e.delta > 6) return
          onPick()
        }}
      >
        <WBox size={[spec.w + 0.06, spec.h + 0.06, 0.03]} position={[0, 0, 0]} material={material} cast />
        <mesh position={[0, 0, 0.017]}>
          <planeGeometry args={[spec.w, spec.h]} />
          <meshStandardMaterial map={texture} roughness={0.65} />
        </mesh>
      </group>
    </group>
  )
}

/** 左侧回忆照片墙：错落的原木/香槟金相框、暖光串灯与洗墙灯；留白相框支持挂上本地照片 */
export function PhotoWall() {
  const m = getMaterials()
  const discover = useInteractionStore((s) => s.discover)
  const futurePhoto = useAmbienceStore((s) => s.futurePhoto)

  const wallFrames = useMemo(
    () =>
      wallMemories.map((memory, i) => ({
        memory,
        spec: LAYOUT[i],
        texture: getMemoryTexture(memory, LAYOUT[i].w / LAYOUT[i].h),
      })),
    [],
  )
  const futureTexture = useMemo(
    () =>
      futurePhoto
        ? getUploadedTexture(futurePhoto, FUTURE_LAYOUT.w / FUTURE_LAYOUT.h)
        : getMemoryTexture(futureMemory, FUTURE_LAYOUT.w / FUTURE_LAYOUT.h),
    [futurePhoto],
  )

  const frameMaterial = (kind: FrameSpec['frame']) =>
    kind === 'gold' ? m.gold : kind === 'light' ? m.woodLight : m.wood

  const openMemory = (memory: Memory) => {
    discover(SPOTS.photoWall.id)
    flyAndOpen(SPOTS.photoWall, { type: 'photo', index: memories.indexOf(memory) })
  }

  return (
    <group>
      {/* 记忆相框 */}
      <InteractiveSpot spot={SPOTS.photoWall} onTrigger={() => openMemory(wallMemories[0])}>
        {wallFrames.map(({ memory, spec, texture }) => (
          <Frame key={memory.id} spec={spec} texture={texture} material={frameMaterial(spec.frame)} onPick={() => openMemory(memory)} />
        ))}
      </InteractiveSpot>

      {/* 留白未来相框 */}
      <InteractiveSpot
        spot={SPOTS.futureFrame}
        onTrigger={() => flyAndOpen(SPOTS.futureFrame, { type: 'photo', index: memories.length })}
      >
        <Frame spec={FUTURE_LAYOUT} texture={futureTexture} material={frameMaterial(FUTURE_LAYOUT.frame)} />
      </InteractiveSpot>

      {/* 麻绳串灯 */}
      <StringLights
        points={[
          [WALL_X + 0.02, 2.62, -1.75],
          [WALL_X + 0.03, 2.5, -0.9],
          [WALL_X + 0.03, 2.46, 0.0],
          [WALL_X + 0.03, 2.52, 0.95],
          [WALL_X + 0.02, 2.64, 1.85],
        ]}
        count={30}
      />

      {/* 洗墙暖光 */}
      <WashLight />
    </group>
  )
}
