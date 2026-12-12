import { Canvas } from '@react-three/fiber'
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
import { MeteorShower } from './MeteorShower'
import { Outside } from './Outside'
import { PlayerRig } from './PlayerRig'
import { Porch } from './Porch'
import { Room } from './Room'
import { RoomDetails, SheerCurtains } from './RoomDetails'
import { SpotCapsules } from './SpotCapsules'
import { ChristmasTree } from './zones/ChristmasTree'
import { Bookshelf, FloorPlant, RoundRug } from './zones/DecorZone'
import { DeskZone } from './zones/DeskZone'
import { EntryZone } from './zones/EntryZone'
import { FireplaceSofa } from './zones/FireplaceSofa'
import { PhotoWall } from './zones/PhotoWall'
import { WindowBay } from './zones/WindowBay'

/** 3D 场景根组件：门廊 → 推门 → 客厅六大功能区 */
export function Scene() {
  return (
    <Canvas
      className="h-full w-full"
      shadows="percentage"
      dpr={[1, 1.5]}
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
      <Lighting />
      <GalaxySpotGate />

      <HomeFadeGroup>
        <Outside />
        <Room />
        <RoomDetails />
        <SheerCurtains />
        <Porch />
        <Door />
        <EntryZone />
        <PhotoWall />
        <FireplaceSofa />
        <RoundRug />
        <Bookshelf />
        <FloorPlant />
        <DeskZone />
        <WindowBay />
        <LightShafts />
        <Sparkles count={130} scale={[7.4, 2.8, 6.4]} position={[0, 1.7, 0]} size={1.3} speed={0.14} opacity={0.5} color="#f0d9a8" />
      </HomeFadeGroup>

      <ChristmasTree />
      <Galaxy />
      <StarfieldDome />
      <CosmicWonders />
      <HeroStars />
      <MeteorShower />

      {/* 所有交互点的空间胶囊（统一 DOM 叠加层） */}
      <SpotCapsules />

      <Effects />
    </Canvas>
  )
}
