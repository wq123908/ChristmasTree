import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const tau = Math.PI * 2
const segments = 168
const layers = 24
type Present = { pos: number[]; size: number[]; rot: number }

/** 从树干下的束口垂至地面。外缘压平供礼物落脚，最后一圈向地面折回。 */
function fabricAt(angle: number, t: number) {
  const radial = 0.077 + 1.026 * t + t * (0.007 * Math.sin(9 * angle) + 0.004 * Math.sin(21 * angle))
  const gather = 1 - THREE.MathUtils.smoothstep(t, 0.01, 0.45)
  const pleat = 0.55 * Math.sin(21 * angle + t) + 0.28 * Math.cos(32 * angle - 3 * t) + 0.17 * Math.sin(11 * angle)
  const y = 0.024 + gather * (0.183 * (1 - t) ** 5 + 0.024 * (1 + pleat)) -
    0.021 * THREE.MathUtils.smoothstep(t, 0.961, 1)
  return new THREE.Vector3(radial * Math.cos(angle), y, radial * Math.sin(angle))
}

export function treeSkirt(gifts: Present[]) {
  const fabric = new THREE.PlaneGeometry(1, 1, segments, layers)
  const { position, uv } = fabric.attributes
  const color = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i)
    const p = fabricAt(uv.getX(i) * tau, t)
    position.setXYZ(i, p.x, p.y, p.z)
    uv.setXY(i, p.x * 1.6, p.z * 1.6)
    let value = 0.32 + 0.68 * THREE.MathUtils.smoothstep(t, 0.14, 0.86)
    // 局部坐标中求每只盒子下沿的距离，在地面上压出柔和接触阴影。
    for (const { pos, size, rot } of gifts) {
      const dx = p.x - pos[0], dz = p.z - pos[2]
      const u = Math.abs(dx * Math.cos(rot) - dz * Math.sin(rot)) - size[0] / 2
      const v = Math.abs(dx * Math.sin(rot) + dz * Math.cos(rot)) - size[2] / 2
      value *= 0.42 + 0.58 * THREE.MathUtils.smoothstep(Math.max(u, v), -0.018, 0.077)
    }
    color.setXYZ(i, value, value, value)
  }
  fabric.setAttribute('color', color)
  fabric.computeVertexNormals()

  const trim: THREE.BufferGeometry[] = [0.89, 0.965].map((radius) => {
    const pts = Array.from({ length: segments }, (_, i) => fabricAt(tau * i / segments, radius))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), segments, 0.0034, 5, true)
  })
  // 七颗星绣在面向家门的半圈金边内。
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI / 2 + i * 0.418
    const p = fabricAt(a, 0.927)
    const star = new THREE.Shape()
    for (let k = 0; k < 8; k++) {
      const r = k % 2 ? 0.007 : 0.024
      const x = Math.cos(a + k * tau / 8) * r, z = Math.sin(a + k * tau / 8) * r
      if (k === 0) star.moveTo(x, -z)
      else star.lineTo(x, -z)
    }
    star.closePath()
    trim.push(new THREE.ShapeGeometry(star).rotateX(-Math.PI / 2).translate(p.x, p.y + 0.001, p.z))
  }
  return { fabric, embroidery: mergeGeometries(trim) }
}
