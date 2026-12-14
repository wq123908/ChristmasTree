import { type Camera, Euler, MathUtils, Vector3 } from 'three'
import { HEART_CENTER } from '../data/galaxyStars'

// 镜头略高于爱心，拱桥在轮廓上方。终点仍在星河漫游半径内。
const vantage = new Vector3(0, 2.51, 4.35)
const pitch = Math.atan2(HEART_CENTER[1] - 0.12 - vantage.y, vantage.z - HEART_CENTER[2])

/** 从任意密语星转回正面。分开插值水平角和仰角，转身接近 180° 时不歪头。 */
export function finaleCamera(camera: Camera) {
  const origin = camera.position.clone()
  const from = new Euler().setFromQuaternion(camera.quaternion, 'YXZ')
  const yaw = Math.atan2(Math.sin(from.y), Math.cos(from.y))
  const distance = origin.distanceTo(vantage)
  const angle = Math.hypot(yaw, from.x - pitch)
  const duration = MathUtils.clamp(Math.max(distance / 2.8, angle / 1.42), 0.18, 2.35)
  let elapsed = 0

  return (cam: Camera, delta: number) => {
    elapsed = Math.min(duration, elapsed + Math.min(delta, 0.14))
    const move = MathUtils.smoothstep(elapsed, 0, duration)
    cam.position.lerpVectors(origin, vantage, move)
    cam.rotation.set(MathUtils.lerp(from.x, pitch, move), yaw * (1 - move), 0, 'YXZ')
    return elapsed === duration
  }
}
