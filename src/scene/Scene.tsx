import { useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { Door } from './Door'
import { Effects } from './Effects'
import { Galaxy } from './Galaxy'
import { CosmicWonders } from './CosmicWonders'
import { StarfieldDome } from './StarfieldDome'
import { GalaxySpotGate, HomeFadeGroup } from './HomeFadeGroup'
import { GesturePicker } from './GesturePicker'
import { HeroStars } from './HeroStars'
import { PORCH_CAMERA } from './layout'
import { Lighting } from './Lighting'
import { LightShafts } from './LightShafts'
import { MagpieBridge } from './MagpieBridge'
import { MeteorShower } from './MeteorShower'
import { Outside } from './Outside'
import { PlayerRig } from './PlayerRig'
import { Porch } from './Porch'
import { Room } from './Room'
import { RoomDetails, SheerCurtains } from './RoomDetails'
import { SpotCapsules } from './SpotCapsules'
import { ChristmasTree, TreeLights } from './zones/ChristmasTree'
import { Bookshelf, FloorPlant } from './zones/DecorZone'
import { Bedrooms, masterPendants } from './zones/Bedrooms'
import { DayRooms } from './zones/DayRooms'
import { DeskZone } from './zones/DeskZone'
import { EntryZone } from './zones/EntryZone'
import { CinemaCorner } from './zones/CinemaCorner'
import { ReadingLamp } from './zones/ReadingLamp'
import { InteractiveSpot } from './InteractiveSpot'
import { SPOTS } from '../data/spots'
import { moods, qualities, useAmbienceStore } from '../store/useAmbienceStore'
import { PhotoWall } from './zones/PhotoWall'
import { WindowBay } from './zones/WindowBay'
import { Voyages } from './voyages/Voyages'
import { isDestination } from '../data/voyages'
import { useSceneStore } from '../store/useSceneStore'

/** 门廊等待时预热首次展开星河才可见的材质。 */
function Warmup() {
  const { scene, gl, camera } = useThree()
  useEffect(() => {
    const handle = window.setTimeout(() => {
      void gl.compileAsync(scene, camera).catch(() => {
        // 即时编译仍由 WebGLRenderer 按需完成。
      })
    }, 350)
    return () => window.clearTimeout(handle)
  }, [scene, gl, camera])
  return null
}

/** 限制全屏像素总量，高分屏与窄窗口都保持可用的采样密度。 */
function Resolution() {
  const quality = useAmbienceStore((s) => s.quality)
  const size = useThree((s) => s.size)
  const setDpr = useThree((s) => s.setDpr)
  useEffect(() => {
    const { pixels, maxRatio } = qualities[quality]
    const ratio = Math.sqrt(pixels / Math.max(1, size.width*size.height))
    setDpr(Math.min(maxRatio,Math.max(0.55,ratio)))
  },[setDpr,size.width,size.height,quality])
  return null
}

/** 两灯共用一个开关，手势提示跟随实际指向的那一盏。 */
function BedsideSwitch() {
  const toggle = useAmbienceStore((s) => s.toggleBedside)
  const { opal, soft } = masterPendants()
  useFrame((_, dt) => {
    const { mood, bedsideOn } = useAmbienceStore.getState()
    const target = bedsideOn ? moods[mood].light : 0
    opal.emissiveIntensity = THREE.MathUtils.damp(opal.emissiveIntensity, target, 8, dt)
    soft.opacity = 0.36 * opal.emissiveIntensity
  })
  return <InteractiveSpot spot={SPOTS.bedside} firefly={false} onTrigger={toggle}>
    {[-8.06, -5.08].map((x) =>
      <mesh key={x} position={[x,1.72,-6.94]} userData={{ onSelect: toggle }}>
        <boxGeometry args={[0.45, 0.46, 0.31]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    )}
  </InteractiveSpot>
}

function ChristmasSky() {
  const visible = useSceneStore((s) => !isDestination(s.phase))
  return (
    <group visible={visible}>
      <Lighting />
      <ChristmasTree />
      <Galaxy />
      <StarfieldDome />
      <CosmicWonders />
      <MagpieBridge />
      <HeroStars />
      <MeteorShower />
    </group>
  )
}

export function Scene() {
  return (
    <Canvas
      className="h-full w-full"
      shadows="percentage"
      dpr={[1, 1.25]}
      camera={{ fov: 40, near: 0.08, far: 220, position: PORCH_CAMERA.position }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        // ACES 只在 Effects 里做一次，避免和后期管线叠成两遍色调映射
        gl.toneMapping = THREE.NoToneMapping
        gl.outputColorSpace = THREE.SRGBColorSpace
      }}
    >
      <color attach="background" args={['#04050b']} />

      <PlayerRig />
      <GesturePicker />
      <GalaxySpotGate />

      <HomeFadeGroup>
        <TreeLights />
        <Outside />
        <Room />
        <RoomDetails />
        <SheerCurtains />
        <Porch />
        <Door />
        <EntryZone />
        <PhotoWall />
        <CinemaCorner />
        <ReadingLamp />
        <group position-z={-2}>
          <Bookshelf />
          <group position-x={-0.51}><FloorPlant /></group>
          <DeskZone />
          <WindowBay />
          <LightShafts />
        </group>
        <Bedrooms />
        <BedsideSwitch />
        <InteractiveSpot spot={SPOTS.ac} firefly={false} hit={{ position: SPOTS.ac.position, size: [1.18,0.34,0.32] }}
          onTrigger={() => useAmbienceStore.getState().toggleAC()} />
        <DayRooms />
        <Sparkles count={130} scale={[7.4, 2.8, 6.4]} position={[0, 1.7, 0]} size={1.3} speed={0.14} opacity={0.5} color="#f0d9a8" />
      </HomeFadeGroup>

      <ChristmasSky />
      <Voyages />

      {/* 所有交互点的空间胶囊（统一 DOM 叠加层） */}
      <SpotCapsules />

      <Resolution />
      <Effects />
      <Warmup />
    </Canvas>
  )
}
