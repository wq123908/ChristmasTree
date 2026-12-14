import { Vector3 } from 'three'

const boatOffset = new Vector3()
const hull = new Vector3()

// 船灯、折纸和点击检测使用相同的漂移轨迹。
export function boatPosition(out: Vector3, index: number, time: number) {
  const phase = time * 0.68 + index * 2.6
  return out.set(
    (index ? -0.35 : -1.24) + 0.038 * Math.sin(phase * 0.46),
    0.0025 * Math.sin(phase * 2.1),
    (index ? -1.1 : -0.14) + 0.031 * Math.sin(phase * 0.82),
  )
}

export function touchedBoat(eye: Vector3, direction: Vector3, time: number) {
  for (let i=0; i<2; i++) {
    boatPosition(hull, i, time)
    hull.y += .09
    boatOffset.subVectors(hull, eye)
    const d = boatOffset.dot(direction)
    if (d > 0 && boatOffset.addScaledVector(direction, -d).length() < .32 + .012*d) return hull
  }
  return null
}
