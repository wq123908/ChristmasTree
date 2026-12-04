import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gestureBridge, interactiveObjects, type PickResult } from './gestureBridge'

const _ndc = new THREE.Vector2()

/** 在场景内把光标位置拾取成交互点：遍历登记过的可交互物体，找到最近的一个带 spotId / gestureAction 的祖先 */
export function GesturePicker() {
  const get = useThree((s) => s.get)
  const raycaster = useThree((s) => s.raycaster)

  useEffect(() => {
    const pick = (ndcX: number, ndcY: number): PickResult => {
      const { camera } = get()
      raycaster.setFromCamera(_ndc.set(ndcX, ndcY), camera)
      const hits = raycaster.intersectObjects(Array.from(interactiveObjects), true)
      for (const hit of hits) {
        if (hit.object instanceof THREE.Points || hit.object instanceof THREE.Line) continue
        let node: THREE.Object3D | null = hit.object
        while (node) {
          if (node.userData?.spotId) return { spotId: node.userData.spotId as string }
          if (node.userData?.gestureAction) return { action: node.userData.gestureAction as string }
          node = node.parent
        }
      }
      return null
    }
    gestureBridge.pick = pick
    return () => {
      gestureBridge.pick = null
    }
  }, [get, raycaster])

  return null
}
