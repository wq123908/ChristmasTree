import { useEffect, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import * as THREE from 'three'
import { canReachSpot } from '../data/apartment'
import type { SpotMeta } from '../data/spots'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'
import { getGlowTexture } from './assets'
import { gestureBridge, interactiveObjects, targetOf } from './gestureBridge'

/** 靠近提示的距离区间（米） */
const NEAR = 3.5

type InteractiveSpotProps = {
  spot: SpotMeta
  onTrigger: () => void
  /** 可交互的物体本身：会被包上悬停/点击事件 */
  children?: ReactNode
  /** 额外的隐形点击热区（米），让很小的物件也容易点中 */
  hit?: { position: [number, number, number]; size: [number, number, number] }
  /** 远距萤火微光（星河主星自带光芒，不需要） */
  firefly?: boolean
  /** 临时停用拾取和光晕（例如星座动画期间） */
  hidden?: boolean
}

/**
 * 统一可交互点封装：注册坐标/名称/图标/区域/回调，并渲染三层渐进式提示。
 * 1. 远距离（> 3.5m）：只有一颗呼吸的暖金萤火微光点；
 * 2. 靠近（1.2m ~ 3.5m）：淡入毛玻璃小胶囊（胶囊由 SpotCapsules 统一渲染）；
 * 3. 悬停/聚焦：物体泛起暖金光晕，胶囊展开操作文案（手势模式下切换为 [捏合]）。
 */
export function InteractiveSpot({ spot, onTrigger, children, hit, firefly = true, hidden = false }: InteractiveSpotProps) {
  const glow = getGlowTexture()
  const register = useInteractionStore((s) => s.register)
  const unregister = useInteractionStore((s) => s.unregister)
  const setHover = useInteractionStore((s) => s.setHover)
  const discover = useInteractionStore((s) => s.discover)
  const active = useInteractionStore((s) => s.hoveredId === spot.id || s.focusedId === spot.id)
  const modalOpen = useInteractionStore((s) => s.modal !== null)
  const storeHidden = useInteractionStore((s) => s.hiddenIds.includes(spot.id))
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const disabled = hidden || storeHidden || Boolean(spot.hero) !== isGalaxyMode
  useCursor(active && !disabled)

  useEffect(() => {
    if (!disabled || !active) return
    const state = useInteractionStore.getState()
    if (state.hoveredId === spot.id) state.setHover(null)
    if (state.focusedId === spot.id) state.setFocus(null)
  }, [active, disabled, spot.id])

  const fireflyMaterial = useRef<THREE.SpriteMaterial>(null)
  const halo = useRef<THREE.SpriteMaterial>(null)
  const lights = useRef<THREE.Group>(null)
  const anchor = useRef(new THREE.Vector3(...spot.position))
  const eventGroup = useRef<THREE.Group>(null)
  const phase = useRef(Math.random() * Math.PI * 2)
  const trigger = useRef(onTrigger)
  trigger.current = onTrigger

  useEffect(() => {
    register(spot, () => trigger.current())
    return () => unregister(spot.id)
  }, [spot.id, register, unregister])

  // 登记到手势拾取桥接
  useEffect(() => {
    const group = eventGroup.current
    if (!group) return
    interactiveObjects.add(group)
    return () => {
      interactiveObjects.delete(group)
    }
  }, [])

  useFrame(({ camera, clock }, delta) => {
    const t = clock.elapsedTime
    const reachable = canReachSpot(camera.position.x, camera.position.z, spot.id)
    const enabled = reachable && !disabled && !modalOpen
    if (active && !reachable) {
      const state = useInteractionStore.getState()
      if (state.hoveredId === spot.id) state.setHover(null)
      if (state.focusedId === spot.id) state.setFocus(null)
    }
    const part = [gestureBridge.focus, gestureBridge.hover].find((picked) => picked?.spotId === spot.id)?.part
    if (active && part) part.getWorldPosition(anchor.current)
    else anchor.current.set(...spot.position)
    const distance = camera.position.distanceTo(anchor.current)
    const fireflyOn = firefly && enabled && !active && distance >= NEAR + 0.3
    // 交互点登记的是世界坐标，书桌、窗台、树等父组可能自带位移。
    const group = lights.current
    if (group?.parent && (fireflyOn || active)) group.parent.worldToLocal(group.position.copy(anchor.current))
    const k = 1 - Math.exp(-6 * Math.min(delta, 0.05))
    if (fireflyMaterial.current) {
      const breathe = 0.5 + 0.32 * Math.sin(t * 1.7 + phase.current)
      fireflyMaterial.current.opacity += ((fireflyOn ? breathe : 0) - fireflyMaterial.current.opacity) * k
    }
    if (halo.current) {
      const target = active && enabled ? 0.5 + 0.08 * Math.sin(t * 3) : 0
      halo.current.opacity += (target - halo.current.opacity) * k
    }
  })

  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    gestureBridge.hover = targetOf(e.object)
    setHover(spot.id)
  }
  const onPointerOut = () => {
    if (gestureBridge.hover?.spotId === spot.id) gestureBridge.hover = null
    if (useInteractionStore.getState().hoveredId === spot.id) setHover(null)
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 6 || disabled || !canReachSpot(e.camera.position.x, e.camera.position.z, spot.id)) return
    discover(spot.id)
    const onSelect = targetOf(e.object)?.part?.userData.onSelect ?? trigger.current
    onSelect()
  }

  const haloSize = (spot.glow ?? 0.3) * 2.4

  return (
    <group>
      <group ref={eventGroup} userData={{ spotId: spot.id, pickDisabled: disabled }} onPointerOver={onPointerOver} onPointerOut={onPointerOut} onClick={onClick}>
        {children}
        {hit && (
          <mesh position={hit.position}>
            <boxGeometry args={hit.size} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
      </group>

      <group ref={lights}>
      {/* 第 1 层：远距微光 */}
      {firefly && (
        <sprite scale={[0.2, 0.2, 1]} renderOrder={4}>
          <spriteMaterial
            ref={fireflyMaterial}
            map={glow}
            color="#ffcf8a"
            opacity={0}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      )}

      {/* 第 3 层：悬停/聚焦时的暖金光晕 */}
      <sprite scale={[haloSize, haloSize, 1]} renderOrder={4}>
        <spriteMaterial
          ref={halo}
          map={glow}
          color="#ffbe6b"
          opacity={0}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      </group>
    </group>
  )
}
