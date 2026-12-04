import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SPOT_LIST } from '../data/spots'
import { useInteractionStore } from '../store/useInteractionStore'
import { useGalaxyStore } from '../store/useGalaxyStore'
import { useSceneStore } from '../store/useSceneStore'
import { galaxyMorph } from './galaxyState'
import { capsuleElements, capsuleShown } from './capsuleRegistry'

/** 靠近提示的距离区间（米），与 InteractiveSpot 保持一致 */
const NEAR = 3.5
const TOO_CLOSE = 0.85

const _point = new THREE.Vector3()
const _anchor = new THREE.Vector3()

/**
 * 在 Canvas 内每帧把各交互点的 3D 锚点投影到屏幕，并按距离/悬停状态
 * 决定对应胶囊（由 CapsuleLayer 在 DOM 侧渲染）是否显示。
 */
export function SpotCapsules() {
  useFrame(({ camera, size }) => {
    const { hoveredId, focusedId, modal, hiddenIds } = useInteractionStore.getState()
    const heroVisible = galaxyMorph.value > 0.75 && !useGalaxyStore.getState().finaleActive
    const exploring = useSceneStore.getState().phase === 'explore'
    for (const spot of SPOT_LIST) {
      const el = capsuleElements[spot.id]
      if (!el) continue
      _anchor.set(spot.position[0], spot.position[1], spot.position[2])
      const distance = camera.position.distanceTo(_anchor)
      const active = hoveredId === spot.id || focusedId === spot.id
      _point.copy(_anchor)
      _point.y += spot.lift ?? 0.22
      _point.project(camera)
      const visible =
        exploring &&
        modal === null &&
        !hiddenIds.includes(spot.id) &&
        (!spot.hero || heroVisible) &&
        (active || (distance < NEAR && distance > TOO_CLOSE)) &&
        _point.z < 1
      const x = (_point.x * 0.5 + 0.5) * size.width
      const y = (-_point.y * 0.5 + 0.5) * size.height
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`
      if (visible !== capsuleShown[spot.id]) {
        capsuleShown[spot.id] = visible
        el.style.opacity = visible ? '1' : '0'
        el.style.visibility = visible ? 'visible' : 'hidden'
      }
    }
  })
  return null
}
