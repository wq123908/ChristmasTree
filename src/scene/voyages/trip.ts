import { MathUtils, Vector3, Vector4, type Camera } from 'three'
import type { Destination } from '../../data/voyages'
import { gestureInput } from '../gestureInput'
import { touchedBoat } from '../wetland/journey'
import { frameOpening, opening, setShotLens, shotSeconds } from './opening'

const ray = new Vector3()
const rings = Array.from({ length: 6 }, () => new Vector4(0, 0, -100, 0))

// 镜头、水纹、天光共用同一段旅程的时间。每次离开后不再推进。
export const trip = {
  time: 0, rings, point: new Vector3(), pulse: -100, touch: null as null | { x: number; y: number; heart: boolean },
  heart: -100, center: new Vector3(), right: new Vector3(), up: new Vector3(),
  tap(x: number, y: number, heart = false) {
    trip.touch = { x, y, heart }
  },
}

export function startWalk(destination: Destination, still = false) {
  const shot = opening(destination, still)
  trip.point.set(0, 0, 0)
  trip.time = 0
  trip.touch = null
  trip.pulse = -100
  trip.heart = -100
  for (const wave of rings) wave.set(0, 0, -100, 0)
  return {
    ...shot, velocity: new Vector3(), directed: !still && shotSeconds[destination] > 0,
    heading: shot.yaw, elevation: shot.pitch, still,
    steps: 0, lastStep: 0, ringIndex: 0,
  }
}

type Walk = ReturnType<typeof startWalk>

function ripple(walk: Walk, x: number, z: number, energy: number) {
  rings[walk.ringIndex].set(x, z, trip.time, energy)
  walk.ringIndex = (walk.ringIndex + 1) % rings.length
}

/** 四处风景共用漫步、触碰与比心，边缘柔和地限制在步行范围内。 */
export function advanceTrip(walk: Walk, camera: Camera, keys: Set<string>, delta: number) {
  const dt = Math.min(delta, 0.1)
  trip.time += dt
  const palm = gestureInput.active
  const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'))
    + (palm ? gestureInput.move : 0)
  const side = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
  if (walk.directed) {
    const looking = walk.yaw !== walk.heading || walk.pitch !== walk.elevation ||
      (palm && (gestureInput.pitchRate !== 0 || gestureInput.yawRate !== 0))
    if (looking || forward || side || trip.touch) {
      walk.directed = false
    } else {
      frameOpening(walk, trip.time)
      walk.heading = walk.yaw
      walk.elevation = walk.pitch
      walk.directed = trip.time < shotSeconds[walk.destination]
    }
  }
  setShotLens(camera, walk)
  if (palm) {
    walk.yaw += gestureInput.yawRate * dt
    walk.pitch = MathUtils.clamp(walk.pitch + gestureInput.pitchRate * dt, -1.42, 1.42)
  }
  // 运镜期间精确同步，避免插值舍入误差被当作拖动输入而提前停镜。
  if (!walk.directed) {
    walk.heading = MathUtils.damp(walk.heading, walk.yaw, 14, dt)
    walk.elevation = MathUtils.damp(walk.elevation, walk.pitch, 14, dt)
  }
  const c = Math.cos(walk.heading), s = Math.sin(walk.heading)
  const speed = 1.32 / Math.max(1, Math.hypot(forward, side))
  const { position: p, velocity: v } = walk
  if (forward || side) p.y = MathUtils.damp(p.y, 1.46, 2.2, dt)
  v.x = MathUtils.damp(v.x, (side * c - forward * s) * speed, 7, dt)
  v.z = MathUtils.damp(v.z, (-forward * c - side * s) * speed, 7, dt)
  const x = p.x, z = p.z
  p.addScaledVector(v, dt)
  const edge = Math.max(1, Math.hypot(p.x / 5.5, (p.z - 1) / 6.5))
  p.x /= edge
  p.z = 1 + (p.z - 1) / edge
  walk.steps += Math.hypot(p.x - x, p.z - z)
  if (walk.steps - walk.lastStep > 0.74) {
    walk.lastStep = walk.steps
    ripple(walk, p.x, p.z, 0.48)
  }
  camera.position.copy(p)
  if (!walk.still) camera.position.y += Math.sin(trip.time * 0.7) * 0.006 + Math.sin(walk.steps * 4.25) * v.length() * 0.013
  camera.rotation.set(walk.elevation, walk.heading, 0, 'YXZ')
  if (trip.touch) {
    const { x: ndcX, y: ndcY, heart } = trip.touch
    trip.touch = null
    camera.updateMatrixWorld()
    ray.set(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize()
    // 触碰天幕时让回应落在前方，俯视时则与指尖在地面的投影重合。
    const dist = ray.y < -0.08 ? camera.position.y / -ray.y : 6
    const boat = walk.destination === 'wetland' && touchedBoat(camera.position, ray, trip.time)
    trip.point.set(boat ? boat.x : p.x + ray.x * dist, 0, boat ? boat.z : p.z + ray.z * dist)
    ripple(walk, trip.point.x, trip.point.z, heart || boat ? 2 : 1.25)
    if (heart || boat) {
      trip.heart = trip.time
      // 从贴近船头的俯视角触发也能看全萤火，随后的转身不会把它带走。
      const depth = Math.min(5.5, (camera.position.y - .14) / Math.max(.1, -Math.sin(walk.elevation) + .23*Math.cos(walk.elevation)))
      trip.center.set(0, .035, -1).applyQuaternion(camera.quaternion).multiplyScalar(depth).add(camera.position)
      trip.right.set(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(depth/5.5)
      trip.up.set(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(depth/5.5)
    }
    trip.pulse = trip.time
  }
}
