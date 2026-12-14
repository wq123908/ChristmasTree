import * as THREE from 'three'
import { Furniture, type Position } from './zones/dayFurniture'

export const galleryLights = [-1.22, -0.04, 1.06]
export const cinemaLights = [-0.84, 0.19, 1.22]
export const rails = [-2.21, 2.21]

/** 两排窄轨只占两侧，进门视线中间给树尖留白。 */
export function loungeCeiling(strip: THREE.MeshBasicMaterial) {
  const f = new Furniture()
  const { m } = f
  const graphite = new THREE.MeshStandardMaterial({ color: '#302d2a', metalness: 0.35, roughness: 0.44 })
  // 每个筒灯都带深色反光杯和内缩的发光透镜。
  function inset(x: number, z: number) {
    const top: Position = [x, 3.225, z]
    f.lathe(graphite, top, [[0.024,-0.002], [0.042,-0.009], [0.046,-0.009], [0.054,-0.005], [0.054,0.001]])
    f.drum(strip, [x, 3.223, z], 0.024, 0.0015)
    f.rim(m.bronze, [x, 3.217, z], 0.045, 0.0015)
  }
  for (const z of galleryLights) inset(-3.68, z)
  for (const z of cinemaLights) inset(3.68, z)
  for (const x of [-3.68, 3.68]) {
    for (const z of [-4.53, -2.97, 2.46]) inset(x, z)
  }
  for (const x of rails) {
    f.block(graphite, [x, 3.392, -1], [0.046, 0.019, 6.52])
    for (const side of [-1,1]) {
      f.block(m.iron, [x + side * 0.021, 3.381, -1], [0.004, 0.008, 6.52])
    }
    for (const [z, length] of [[-2.49, 1.24], [-0.74, 0.62], [1.38, 0.89]]) {
      f.block(strip, [x,3.38,z], [0.032,0.009,length], 0.003)
    }
    // 小型可调灯头用转轴连接轨道，下方保留一圈防眩光边。
    for (const z of [-3.74, 0.27]) {
      const joint: Position = [x,3.345,z]
      const turn = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0,-1,0), new THREE.Vector3(Math.sign(x)*0.32,-2.88,-0.43).normalize(),
      )
      const offset = (y: number) => new THREE.Vector3(0,y,0).applyQuaternion(turn).add(new THREE.Vector3(...joint)).toArray()
      f.drum(graphite, [x,3.365,z], 0.013, 0.045)
      f.rod(graphite, offset(0.004), offset(-0.085), 0.039)
      f.rod(m.bronze, offset(-0.084), offset(-0.087), 0.0395)
      f.rod(graphite, offset(-0.087), offset(-0.098), 0.039)
      f.rod(strip, offset(-0.098), offset(-0.099), 0.027)
    }
  }
  // 窗帘一侧让出轨道，回风口放在入门一侧的吊顶内。
  for (const x of [-1.9,1.9]) {
    f.block(m.iron, [x,3.224,3.28], [2.93,0.006,0.094])
    for (let k = -1; k <= 1; k++) {
      f.block(m.stone, [x,3.22,3.28 + k*0.023], [2.92,0.009,0.004])
    }
    for (const dx of [-0.98,0,0.98]) f.block(graphite, [x+dx,3.218,3.28], [0.012,0.005,0.094])
  }
  return f.bake()
}
