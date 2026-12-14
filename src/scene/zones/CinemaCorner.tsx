import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { coupleConfig } from '../../data/coupleConfig'
import { SPOTS } from '../../data/spots'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useSceneStore } from '../../store/useSceneStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { musicEngine } from '../../systems/musicBox'
import { createVinylTexture } from '../../textures/graphics'
import { InteractiveSpot } from '../InteractiveSpot'
import { galaxyMorph } from '../galaxyState'
import { getMaterials } from '../materials'
import { WBox } from '../WBox'

import { CinemaWall } from './CinemaWall'
import { cocoaSet, cocoaSteam } from './cocoaSet'
import { Lounge } from './Lounge'

function CocoaService() {
  const set = useMemo(cocoaSet, [])
  const steam = useMemo(cocoaSteam, [])
  const heat = useRef(0)
  const timer = useRef<number | null>(null)
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
  }, [])
  useFrame(({ clock }, dt) => {
    const u = steam.uniforms
    heat.current = Math.max(0, heat.current - dt)
    u.time.value = clock.elapsedTime
    u.heat.value = THREE.MathUtils.damp(u.heat.value, Math.min(1, heat.current), 7, dt)
    u.fade.value = 1 - THREE.MathUtils.smoothstep(galaxyMorph.value, 0.25, 0.65)
  })

  const trigger = () => {
    heat.current = 2.8
    if (timer.current !== null) return
    timer.current = window.setTimeout(() => {
      timer.current = null
      const { modal, openModal } = useInteractionStore.getState()
      if (!useSceneStore.getState().isGalaxyMode && !modal) openModal({ type: 'cocoa' })
    }, 800)
  }

  return (
    <InteractiveSpot
      spot={SPOTS.cocoa}
      onTrigger={trigger}
      hit={{ position: [2.9, 0.52, -0.2], size: [0.52, 0.24, 0.58] }}
    >
      {set.map(({ geometry, material }) => (
        <mesh key={material.uuid} geometry={geometry} material={material} raycast={() => null}
          castShadow={!material.transparent} receiveShadow={!material.transparent} />
      ))}
      <mesh geometry={steam.geo} material={steam.material} raycast={() => null} />
    </InteractiveSpot>
  )
}

let noteTexture: THREE.CanvasTexture | null = null
function getNoteTexture() {
  if (noteTexture) return noteTexture
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.font = '96px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffd98a'
  ctx.shadowColor = 'rgba(255, 190, 110, 0.9)'
  ctx.shadowBlur = 14
  ctx.fillText('♪', 64, 68)
  noteTexture = new THREE.CanvasTexture(canvas)
  noteTexture.colorSpace = THREE.SRGBColorSpace
  return noteTexture
}

/** 唱片转动时飘起的淡金色音符 */
function NoteParticles() {
  const playing = useAmbienceStore((s) => s.musicPlaying)
  const sprites = useRef<(THREE.Sprite | null)[]>([])
  const texture = useMemo(getNoteTexture, [])
  const seeds = useMemo(
    () => Array.from({ length: 7 }, (_, i) => ({ phase: i / 7, sway: 0.6 + i * 0.17, drift: (i % 3) - 1 })),
    [],
  )
  useFrame(({ clock }) => {
    if (!playing) return
    const t = clock.elapsedTime
    seeds.forEach((seed, i) => {
      const sprite = sprites.current[i]
      if (!sprite) return
      const p = (t * 0.32 + seed.phase) % 1
      sprite.position.set(
        -0.04 + seed.drift * 0.1 + Math.sin(t * seed.sway + i) * 0.07,
        0.72 + p * 0.95,
        Math.cos(t * seed.sway * 0.8 + i) * 0.07,
      )
      sprite.material.opacity = Math.sin(Math.PI * p) * 0.9
      const s = 0.06 + p * 0.05
      sprite.scale.set(s, s, 1)
    })
  })
  if (!playing) return null
  return (
    <>
      {seeds.map((_, i) => (
        <sprite
          key={i}
          ref={(sprite) => {
            sprites.current[i] = sprite
          }}
          position={[-0.04, 0.75, 0]}
        >
          <spriteMaterial map={texture} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </>
  )
}

function RecordPlayer() {
  const m = getMaterials()
  const vinyl = useMemo(() => createVinylTexture(), [])
  const disc = useRef<THREE.Mesh>(null)
  const playing = useAmbienceStore((s) => s.musicPlaying)
  const trackIndex = useAmbienceStore((s) => s.trackIndex)
  const setMusic = useAmbienceStore((s) => s.setMusic)
  const showToast = useInteractionStore((s) => s.showToast)

  useFrame((_, delta) => {
    if (disc.current && playing) disc.current.rotation.y -= delta * 1.8
  })

  const trigger = () => {
    const { playlist } = coupleConfig
    const next = playing ? (trackIndex + 1) % playlist.length : trackIndex % playlist.length
    const item = playlist[next]
    musicEngine.play(item)
    setMusic(true, next)
    showToast(playing ? `切到下一首 · ${item.title}` : `正在播放 · ${item.title}`)
  }

  return (
    <group position={[1.9, 0, 1.15]}>
      {/* 边几 */}
      <mesh position={[0, 0.55, 0]} material={m.wood} castShadow receiveShadow>
        <cylinderGeometry args={[0.27, 0.27, 0.03, 32]} />
      </mesh>
      <mesh position={[0, 0.275, 0]} material={m.woodDark} castShadow>
        <cylinderGeometry args={[0.03, 0.045, 0.55, 12]} />
      </mesh>
      <mesh position={[0, 0.012, 0]} material={m.woodDark}>
        <cylinderGeometry args={[0.17, 0.19, 0.024, 24]} />
      </mesh>
      {/* 唱机 */}
      <InteractiveSpot
        spot={SPOTS.record}
        onTrigger={trigger}
        hit={{ position: [0, 0.62, 0], size: [0.5, 0.34, 0.42] }}
      >
        <RoundedBox args={[0.38, 0.08, 0.3]} radius={0.009} smoothness={2} position={[0, 0.605, 0]} material={m.woodDark} castShadow />
        <WBox size={[0.34, 0.005, 0.266]} position={[0, 0.645, 0]} material={m.iron} />
        <mesh position={[-0.04, 0.665, 0]} material={m.brass}>
          <cylinderGeometry args={[0.004,0.004,0.019,14]} />
        </mesh>
        <mesh ref={disc} position={[-0.04, 0.652, 0]} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.135, 0.135, 0.012, 40]} />
          <meshStandardMaterial map={vinyl} roughness={0.35} />
        </mesh>
        <mesh position={[0.106, 0.684, 0.015]} rotation={[Math.PI / 2, 0.34, 0]} material={m.brass}>
          <cylinderGeometry args={[0.004, 0.004, 0.204, 12]} />
        </mesh>
        <WBox size={[0.018,0.016,0.036]} position={[0.07,0.674,-0.078]} material={m.iron} />
        <mesh position={[0.14, 0.65, 0.12]} material={m.brass}>
          <cylinderGeometry args={[0.018, 0.018, 0.02, 12]} />
        </mesh>
        <mesh position={[0.13, 0.652, -0.1]} material={m.brass}>
          <cylinderGeometry args={[0.014, 0.014, 0.016, 12]} />
        </mesh>
      </InteractiveSpot>
      <NoteParticles />
    </group>
  )
}


export function CinemaCorner() {
  return <>
    <CinemaWall />
    <Lounge />
    <CocoaService />
    <RecordPlayer />
  </>
}
