import { MathUtils, Vector3, type Camera, type PerspectiveCamera } from 'three'
import type { Destination } from '../../data/voyages'

// 与风景共用时钟。中途交给访客时，沿用刚才那个镜头的位置、视线和焦距。
export const shotSeconds = { wetland: 0, clouds: 7.6, meadow: 8, tide: 9.6 } as const

type Shot = {
  destination: Destination
  position: Vector3
  yaw: number
  pitch: number
  fov: number
}

export function frameOpening(shot: Shot, seconds: number) {
  const { destination, position } = shot
  if (destination === 'wetland') {
    position.set(0, 1.46, 3.8)
    shot.yaw = 0
    shot.pitch = Math.atan2(2.95 - 1.46, 13.8)
    shot.fov = 60
    return
  }

  const t = Math.min(1, seconds / shotSeconds[destination])
  // 切入时已在移动，收镜时速度归零。横向绕行先于垂直抬升。
  const glide = t * (2 - t)
  const arc = Math.sin(Math.PI * glide)
  if (destination === 'clouds') {
    // 先贴近鲸腹，顺着母鲸的方向后撤，让幼鲸和远处的云层进入画幅。
    const follow = t * (1 + t - t * t)
    position.set(-.87 * arc, 1.25 + .21 * glide, 2.8 * glide)
    shot.yaw = -.16 + .4 * follow
    shot.pitch = .275 + .052 * arc + .015 * glide
    shot.fov = 52 - glide
  } else if (destination === 'meadow') {
    // 沿花间小径向右掠过，跟着天灯抬头，最后把秋千留在视野中央。
    position.set(-1 + glide + .52 * arc, 1.19 + .27 * glide + .19 * arc, 3.5 * (1 - glide))
    shot.yaw = -.041 * (1 - glide) + .049 * arc
    shot.pitch = .15 + .025 * glide + .043 * arc
    shot.fov = 51 - 2 * arc + 1.5 * glide
  } else {
    // 先让近处的潮水经过脚下，日轮接近地平线才把视线移向星空。
    const lift = MathUtils.smootherstep(t, .18, 1)
    const approach = .8 * MathUtils.smoothstep(t, 0, .44) + 2 * MathUtils.smootherstep(t, .41, 1)
    position.set(-1 + glide - .62 * arc, .68 + .78 * MathUtils.smoothstep(t, 0, .88), 2.8 - approach)
    shot.yaw = .035 * (1 - glide) - .048 * arc
    shot.pitch = .04 - .03 * arc + .127 * lift
    shot.fov = 49 + 4 * lift
  }
}

export function opening(destination: Destination, still = false): Shot {
  const shot = { destination, position: new Vector3(), yaw: 0, pitch: 0, fov: 60 }
  frameOpening(shot, still ? shotSeconds[destination] : 0)
  return shot
}

export function setShotLens(camera: Camera, shot: Shot) {
  const lens = camera as PerspectiveCamera
  if (!lens.isPerspectiveCamera) return
  // 窄窗口给双鲸和两架秋千多留一些水平视角。
  const fov = shot.destination === 'wetland' ? 60 :
    shot.fov + 18 * (1 - MathUtils.smoothstep(lens.aspect, .65, 1.65))
  if (lens.fov !== fov) {
    lens.fov = fov
    lens.updateProjectionMatrix()
  }
}
