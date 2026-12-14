import * as THREE from 'three'

export const fanHeights = [0.18, 0.30, 0.42]
export const deskCenter = (side: number): [number, number, number] => [-6.56 + side * 0.84, 0.765, -0.89]
export function deskView(side: number) {
  const [x] = deskCenter(side)
  const position: [number, number, number] = [x - side * 0.10, 1.16, 0.18]
  const lookAt: [number, number, number] = [x, 0.997, -0.85]
  return { position, lookAt }
}

export function towerPose(side: number) {
  const position: [number, number, number] = [-6.56 + side * 1.724, 0.765, -0.854]
  return { position, yaw: -0.67 * side }
}

// 叶片沿半径后掠，叶尖减小攻角。六支风扇共用一个叶轮几何体。
export function impeller() {
  const points: number[] = []
  const indices: number[] = []
  const count = 9
  for (let blade = 0; blade < count; blade++) {
    const start = points.length / 3
    for (let i = 0; i <= 7; i++) {
      const t = i / 7
      for (let j = 0; j <= 4; j++) {
        const v = j / 4 - 0.5
        const radius = 0.0128 + t * (0.0306 - 0.003 * v * v)
        const angle = blade * 2 * Math.PI / count - 0.53 * t * t + v * (0.46 + 0.13 * Math.sin(Math.PI * t))
        points.push(radius * Math.cos(angle), radius * Math.sin(angle), v * (0.009 - 0.004 * t) + 0.002 * Math.sin(t * Math.PI))
        if (i > 0 && j > 0) {
          const k = start + 5 * i + j
          indices.push(k-6,k-1,k, k-6,k,k-5)
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function fanMounts() {
  return [-1, 1].flatMap((side) => {
    const { position, yaw } = towerPose(side)
    const base = new THREE.Matrix4().makeRotationY(yaw).setPosition(...position)
    return fanHeights.map((y) => base.clone().multiply(new THREE.Matrix4().makeTranslation(side * 0.148, y, -0.032)))
  })
}
