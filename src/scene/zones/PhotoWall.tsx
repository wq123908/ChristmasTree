import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { futureMemory, memories, wallMemories, type Memory } from '../../data/memories'
import { SPOTS } from '../../data/spots'
import { moods, useAmbienceStore } from '../../store/useAmbienceStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { flyAndOpen } from '../../systems/surprises'
import { getMemoryTexture, getUploadedTexture } from '../../textures/memoryTextures'
import { galaxyMorph } from '../galaxyState'
import { InteractiveSpot } from '../InteractiveSpot'
import { ROOM } from '../layout'
import { StringLights } from '../StringLights'
import { buildGallery, type FrameSpec } from './gallery'
import { Souvenir } from '../voyages/Souvenir'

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

const STRING: [number, number, number][] = [
  [WALL_X + 0.044, 2.62, -1.77],
  [WALL_X + 0.055, 2.5, -0.9],
  [WALL_X + 0.061, 2.46, 0.0],
  [WALL_X + 0.055, 2.52, 0.95],
  [WALL_X + 0.044, 2.62, 1.77],
]

function WashLight() {
  const light = useRef<THREE.PointLight>(null)
  useFrame((_, dt) => {
    const value = 1.5 * moods[useAmbienceStore.getState().mood].light * (1 - 0.8 * galaxyMorph.value)
    if (light.current) light.current.intensity = THREE.MathUtils.damp(light.current.intensity, value, 5, dt)
  })
  return <pointLight ref={light} position={[WALL_X + 0.95, 2.75, 0.1]} color="#ffc98c" intensity={1.5} distance={5.5} decay={2} />
}

function Frame({
  spec,
  texture,
  seaside,
  onPick,
}: {
  spec: FrameSpec
  texture: THREE.Texture
  seaside?: boolean
  onPick?: () => void
}) {
  return (
    <group position={[WALL_X, spec.y, spec.z]} rotation={[0, Math.PI / 2, 0]}>
      <group
        rotation={[0, 0, spec.tilt]}
        userData={{ onSelect: onPick }}
      >
        <mesh position-z={0.03}>
          <planeGeometry args={[spec.w * 0.903, spec.h * 0.903]} />
          <meshStandardMaterial map={texture} roughness={0.79} emissive="#fff5df" emissiveMap={texture} emissiveIntensity={0.13} />
        </mesh>
        {/* 每只相框保留独立命中区域，合批后的装饰不参与手势或鼠标拾取。 */}
        <mesh position-z={0.042}>
          <planeGeometry args={[spec.w+0.048, spec.h+0.048]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        {seaside && <group position={[spec.w*.4,-spec.h*.43,.065]} scale={.066} rotation-z={-.38}>
          <Souvenir kind="tide" />
        </group>}
      </group>
    </group>
  )
}

/** 左侧回忆照片墙：错落的原木/香槟金相框、暖光串灯与洗墙灯；留白相框支持挂上本地照片 */
export function PhotoWall() {
  const gallery = useMemo(() => buildGallery([...LAYOUT, FUTURE_LAYOUT]), [])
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

  const openMemory = (memory: Memory) => {
    discover(SPOTS.photoWall.id)
    flyAndOpen(SPOTS.photoWall, { type: 'photo', index: memories.indexOf(memory) })
  }

  return (
    <group>
      <group position-x={WALL_X} rotation-y={Math.PI / 2}>
        {gallery.map(({ geometry, material }) => (
          <mesh key={material.uuid} geometry={geometry} material={material} receiveShadow={!material.transparent} />
        ))}
      </group>
      {/* 记忆相框 */}
      <InteractiveSpot spot={SPOTS.photoWall} onTrigger={() => openMemory(wallMemories[0])}>
        {wallFrames.map(({ memory, spec, texture }) => (
          <Frame key={memory.id} spec={spec} texture={texture} seaside={memory.id === 'seaside'} onPick={() => openMemory(memory)} />
        ))}
      </InteractiveSpot>

      {/* 留白未来相框 */}
      <InteractiveSpot
        spot={SPOTS.futureFrame}
        onTrigger={() => flyAndOpen(SPOTS.futureFrame, { type: 'photo', index: memories.length })}
      >
        <Frame spec={FUTURE_LAYOUT} texture={futureTexture} />
      </InteractiveSpot>

      {/* 麻绳串灯 */}
      <StringLights points={STRING} count={30} bulbSize={0.014} />

      {/* 洗墙暖光 */}
      <WashLight />
    </group>
  )
}
