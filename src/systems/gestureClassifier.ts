export type Point = { x: number; y: number; z?: number }
export type GestureMode = 'none' | 'palm' | 'point' | 'pinch' | 'fist' | 'victory' | 'heart'

export type HandShape = {
  mode: GestureMode
  /** 拇指尖与食指尖的距离（按手掌尺寸归一化） */
  pinchDistance: number
  /** 手掌尺寸（手腕 → 中指根） */
  size: number
  /** 手掌中心 */
  center: Point
  /** 食指尖 */
  indexTip: Point
  /** 拇指尖 */
  thumbTip: Point
}

const WRIST = 0
const THUMB_TIP = 4
const INDEX_MCP = 5
const INDEX_PIP = 6
const INDEX_TIP = 8
const MIDDLE_MCP = 9
const MIDDLE_PIP = 10
const MIDDLE_TIP = 12
const RING_PIP = 14
const RING_TIP = 16
const PINKY_MCP = 17
const PINKY_PIP = 18
const PINKY_TIP = 20

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** 捏合判定阈值（进入 / 退出），用于防抖 */
export const PINCH_ENTER = 0.3
export const PINCH_EXIT = 0.42

/** 双手大爱心，上方两食指相接，下方两拇指相接，手心分居两侧。
 * 坐标以掌长归一化，排除双拳并拢、两个捏合、双掌展开和单手 V。 */
export function formsHeart(a: HandShape, b: HandShape): boolean {
  const scale = (a.size + b.size) / 2
  if (scale < 0.035 || Math.min(a.size, b.size) < 0.52 * scale) return false
  const [left, right] = a.center.x < b.center.x ? [a, b] : [b, a]
  const gap = right.center.x - left.center.x
  if (gap < scale * 0.74 || gap > scale * 3.4) return false
  if (dist(left.indexTip, right.indexTip) > scale * 0.64 || dist(left.thumbTip, right.thumbTip) > scale * 0.64) return false
  if (a.thumbTip.y - a.indexTip.y < scale * 0.48 || b.thumbTip.y - b.indexTip.y < scale * 0.48) return false
  const upperX = (a.indexTip.x + b.indexTip.x) / 2
  const lowerX = (a.thumbTip.x + b.thumbTip.x) / 2
  return Math.abs(upperX - lowerX) < 0.65 * scale &&
    Math.min(upperX, lowerX) > left.center.x + 0.1 * scale &&
    Math.max(upperX, lowerX) < right.center.x - 0.1 * scale
}

/** 根据 21 个手部关键点判断当前手势形状（纯函数，便于单独验证） */
export function describeHand(lm: Point[]): HandShape {
  const wrist = lm[WRIST]
  const size = Math.max(dist(wrist, lm[MIDDLE_MCP]), 1e-4)
  const extended = (tip: number, pip: number) => dist(lm[tip], wrist) > dist(lm[pip], wrist) * 1.12
  const index = extended(INDEX_TIP, INDEX_PIP)
  const middle = extended(MIDDLE_TIP, MIDDLE_PIP)
  const ring = extended(RING_TIP, RING_PIP)
  const pinky = extended(PINKY_TIP, PINKY_PIP)
  const pinchDistance = dist(lm[THUMB_TIP], lm[INDEX_TIP]) / size
  // 握拳时食指指尖蜷进掌心（靠近手腕），捏合时指尖在掌外，两指相触
  const indexReach = dist(lm[INDEX_TIP], wrist) / size

  let mode: GestureMode = 'none'
  if (pinchDistance < PINCH_ENTER && indexReach > 1.2) mode = 'pinch'
  else if (index && middle && !ring && !pinky) mode = 'victory'
  else if (index && !middle && !ring && !pinky) mode = 'point'
  else if (!index && !middle && !ring && !pinky) mode = 'fist'
  else if (index && middle && ring && pinky) mode = 'palm'

  return {
    mode,
    pinchDistance,
    size,
    center: {
      x: (wrist.x + lm[INDEX_MCP].x + lm[PINKY_MCP].x) / 3,
      y: (wrist.y + lm[INDEX_MCP].y + lm[PINKY_MCP].y) / 3,
    },
    indexTip: lm[INDEX_TIP],
    thumbTip: lm[THUMB_TIP],
  }
}
