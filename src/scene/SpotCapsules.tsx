import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { canReachSpot } from '../data/apartment'
import { isDestination, journeys } from '../data/voyages'
import { SPOT_LIST } from '../data/spots'
import { useInteractionStore } from '../store/useInteractionStore'
import { useGalaxyStore } from '../store/useGalaxyStore'
import { useSceneStore } from '../store/useSceneStore'
import { gestureBridge } from './gestureBridge'
import { galaxyMorph } from './galaxyState'
import { capsuleElements, capsuleShown } from './capsuleRegistry'

/** 靠近提示的距离区间（米），与 InteractiveSpot 保持一致 */
const NEAR = 3.5
const TOO_CLOSE = 0.85

const _point = new THREE.Vector3()
const _anchor = new THREE.Vector3()
const taken: { x: number; y: number; halfWidth: number }[] = []

/**
 * 在 Canvas 内每帧把各交互点的 3D 锚点投影到屏幕，并按距离/悬停状态
 * 决定对应胶囊（由 CapsuleLayer 在 DOM 侧渲染）是否显示。
 */
export function SpotCapsules() {
  useFrame(({ camera, size }) => {
    const { hoveredId, focusedId, modal, hiddenIds } = useInteractionStore.getState()
    const { finalePending, finaleActive } = useGalaxyStore.getState()
    const heroVisible = galaxyMorph.value > 0.75 && !finalePending && !finaleActive
    const exploring = useSceneStore.getState().phase === 'explore'
    camera.updateMatrixWorld()
    taken.length = 0
    const selected = focusedId ?? hoveredId
    const spots = selected ? [...SPOT_LIST].sort((a,b) => Number(b.id === selected)-Number(a.id === selected)) : SPOT_LIST
    for (const spot of spots) {
      const el = capsuleElements[spot.id]
      if (!el) continue
      _anchor.set(spot.position[0], spot.position[1], spot.position[2])
      const hit = focusedId === spot.id ? gestureBridge.focus : hoveredId === spot.id ? gestureBridge.hover : null
      if (hit?.spotId === spot.id) hit.part?.getWorldPosition(_anchor)
      const souvenir = hit?.spotId === spot.id ? hit.part?.userData.souvenir : undefined
      if (el.dataset.souvenir !== souvenir) {
        if (isDestination(souvenir)) {
          el.dataset.souvenir = souvenir
          const name = el.querySelector('[data-return-name]')
          if (name) name.textContent = journeys[souvenir].name
        } else delete el.dataset.souvenir
      }
      const distance = camera.position.distanceTo(_anchor)
      const active = hoveredId === spot.id || focusedId === spot.id
      _point.copy(_anchor)
      _point.y += souvenir ? 0.105 : spot.lift ?? 0.22
      _point.project(camera)
      let visible =
        exploring && canReachSpot(camera.position.x, camera.position.z, spot.id) &&
        modal === null &&
        !hiddenIds.includes(spot.id) &&
        (spot.hero ? heroVisible : galaxyMorph.value < 0.12 && !galaxyMorph.hold) &&
        (active || (!spot.hoverOnly && distance < NEAR && distance > TOO_CLOSE)) &&
        _point.z > -1 && _point.z < 1
      if (visible) {
        const x = (_point.x * 0.5 + 0.5) * size.width
        const y = (-_point.y * 0.5 + 0.5) * size.height
        // 优先保留手指指向的物件，避免树下礼物、拍立得和靠近的桌面物件互相遮字。
        const halfWidth = Math.min(size.width/2, 34 + spot.name.length*7.5 + (active ? 76 : 0))
        const labelX = THREE.MathUtils.clamp(x, halfWidth, size.width-halfWidth)
        visible = x > 0 && x < size.width && y > 35 && y < size.height &&
          !taken.some((p) => Math.abs(p.x-labelX) < p.halfWidth+halfWidth && Math.abs(p.y-y) < 40)
        if (visible) {
          taken.push({x: labelX, y, halfWidth})
          el.style.transform = `translate3d(${labelX.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`
        }
      }
      if (visible !== capsuleShown[spot.id]) {
        capsuleShown[spot.id] = visible
        el.style.opacity = visible ? '1' : '0'
        el.style.visibility = visible ? 'visible' : 'hidden'
      }
    }
  })
  return null
}
