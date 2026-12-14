import { CatmullRomCurve3, MathUtils, Vector3, type Camera } from 'three'
import { HOME_CAMERA, PORCH_CAMERA } from './layout'

/** 从按下开门时的实际机位出发，门外等待阶段不走室内碰撞。 */
export function entranceCamera(start: Vector3) {
  const curve = new CatmullRomCurve3([
    start.clone(),
    new Vector3(0.06, 1.52, 5.2),
    new Vector3(0.02, 1.56, 4.0),
    new Vector3(0.02, 1.62, 3.35),
    new Vector3(...HOME_CAMERA.position),
  ])
  const from = new Vector3(...PORCH_CAMERA.lookAt)
  const to = new Vector3(...HOME_CAMERA.lookAt)
  const target = new Vector3()
  let elapsed = -0.55
  return (camera: Camera, dt: number) => {
    elapsed += Math.min(dt, 0.14)
    if (elapsed <= 0) return false
    const t = Math.min(1, elapsed / 5.4)
    setArrival(t)
    const distance = t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3
    curve.getPointAt(distance, camera.position)
    camera.lookAt(target.lerpVectors(from, to, MathUtils.smoothstep(t, 0.05, 0.75)))
    return t === 1
  }
}

// 由推门镜头的归一化进度驱动，慢机器上也不会出现灯提前亮完的情况。
export const arrival = { cove: 0, lounge: 0, tree: 0, star: 0 }
export const readingLight = { power: 0 }

export function setArrival(progress: number) {
  if (progress === 1 && arrival.star === 1) return
  if (progress === 0 && arrival.cove === 0) return
  arrival.cove = MathUtils.smoothstep(progress, 0.12, 0.42)
  arrival.lounge = MathUtils.smoothstep(progress, 0.32, 0.57)
  arrival.tree = MathUtils.smoothstep(progress, 0.49, 0.91)
  arrival.star = MathUtils.smoothstep(progress, 0.855, 0.97)
}

// 沿着整条灯线向树尖移动，前后相邻的一小段柔和过渡。
export function bulbPower(fraction: number) {
  return MathUtils.smoothstep(arrival.tree * 1.12 - fraction, 0, 0.12)
}
