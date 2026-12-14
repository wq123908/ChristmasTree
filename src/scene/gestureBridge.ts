import type * as THREE from 'three'

/**
 * 手势光标与 3D 场景之间的桥接：
 * 场景内可交互的物体（InteractiveSpot 的事件组、木门）登记到这里，
 * GestureBridge 提供的 pick() 负责把光标的 NDC 坐标射线拾取成交互点。
 */
export const interactiveObjects = new Set<THREE.Object3D>()

export type PickResult = { spotId?: string; action?: string; part?: THREE.Object3D } | null

/** 多个相框或礼物共用一个探索点，实际确认时保留射线命中的具体物件。 */
export function targetOf(object: THREE.Object3D): PickResult {
  let part: THREE.Object3D | undefined
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (node.userData.onSelect && !part) part = node
    if (node.userData.spotId) return { spotId: node.userData.spotId, part }
    if (node.userData.gestureAction) return { action: node.userData.gestureAction }
  }
  return null
}

export const gestureBridge = {
  pick: null as ((ndcX: number, ndcY: number) => PickResult) | null,
  focus: null as PickResult,
  hover: null as PickResult,
  pointProgress: 0,
}

// 开发模式下暴露，便于在控制台或自动化测试里检查拾取结果
if (import.meta.env.DEV) {
  ;(window as unknown as { __gestureBridge?: typeof gestureBridge; __interactiveObjects?: typeof interactiveObjects }).__gestureBridge = gestureBridge
  ;(window as unknown as { __interactiveObjects?: typeof interactiveObjects }).__interactiveObjects = interactiveObjects
}
