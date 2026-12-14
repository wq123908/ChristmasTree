import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { canReachSpot } from '../data/apartment'
import { useSceneStore } from '../store/useSceneStore'
import { gestureBridge, interactiveObjects, targetOf, type PickResult } from './gestureBridge'

const _ndc = new THREE.Vector2()

// Three 的射线仍能命中不可见组下的网格。沿父链检查，保留透明但可见的点击热区。
function canPick({ object }: THREE.Intersection, camera: THREE.Camera) {
  const { phase } = useSceneStore.getState()
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (!node.visible || node.userData.pickDisabled) return false
    const { spotId, gestureAction } = node.userData
    if (spotId && (phase !== 'explore' || !canReachSpot(camera.position.x, camera.position.z, spotId))) return false
    if (gestureAction === 'door' && phase !== 'porch') return false
  }
  return true
}

/** 在场景内把光标位置拾取成交互点：遍历登记过的可交互物体，找到最近的一个带 spotId / gestureAction 的祖先 */
export function GesturePicker() {
  const get = useThree((s) => s.get)
  const raycaster = useThree((s) => s.raycaster)

  useEffect(() => {
    // 鼠标与触屏在事件冒泡前过滤，覆盖照片墙、树枝拍立得等自带点击事件的子节点。
    const { events, setEvents } = get()
    const previousFilter = events.filter
    setEvents({
      filter: (hits, state) =>
        (previousFilter ? previousFilter(hits, state) : hits).filter((hit) => canPick(hit, state.camera)),
    })

    const pick = (ndcX: number, ndcY: number): PickResult => {
      const { camera } = get()
      raycaster.setFromCamera(_ndc.set(ndcX, ndcY), camera)
      const hits = raycaster.intersectObjects(Array.from(interactiveObjects), true)
      for (const hit of hits) {
        if (hit.object instanceof THREE.Points || hit.object instanceof THREE.Line || !canPick(hit, camera)) continue
        const target = targetOf(hit.object)
        if (target) return target
      }
      return null
    }
    gestureBridge.pick = pick
    return () => {
      setEvents({ filter: previousFilter })
      gestureBridge.pick = null
    }
  }, [get, raycaster])

  return null
}
