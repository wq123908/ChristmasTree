import * as THREE from 'three'
import { Furniture, type Position } from './dayFurniture'

const zero: Position = [0, 0, 0]
const soilHeight = 0.351

// 叶柄顶端、叶尖、半幅、拱高、卷角。朝室内和书桌上方展开，靠近纱帘和花园门的侧面收窄。
const leaves: [Position, Position, number, number, number][] = [
  [[-0.056, 1.14, -0.065], [-0.186, 1.79, -0.161], 0.091, 0.067, 0.45],
  [[0.05, 1.01, -0.04], [0.169, 1.582, -0.144], 0.084, 0.102, -0.46],
  [[0.01, 1.094, 0.013], [0.082, 1.72, 0.068], 0.034, 0.031, -0.81],
  [[-0.11, 0.928, -0.003], [-0.352, 1.26, -0.09], 0.117, 0.132, 0.82],
  [[0.091, 0.838, 0.015], [0.19, 1.248, 0.178], 0.086, 0.154, -0.13],
  [[-0.002, 0.963, 0.071], [-0.18, 1.326, 0.248], 0.115, 0.149, 0.32],
  [[-0.077, 0.714, 0.05], [-0.299, 0.83, 0.145], 0.091, 0.152, -0.35],
  [[-0.022, 0.636, 0.086], [-0.075, 0.7, 0.281], 0.08, 0.13, 0.29],
  [[0.08, 0.678, -0.059], [0.181, 0.825, -0.154], 0.074, 0.138, 0.1],
]

function paint(geo: THREE.BufferGeometry, tint: (i: number, c: THREE.Color) => void) {
  const colors = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
  const c = new THREE.Color()
  for (let i = 0; i < colors.count; i++) {
    tint(i, c)
    colors.setXYZ(i, c.r, c.g, c.b)
  }
  return geo.setAttribute('color', colors)
}

// 细脉从中央叶肋向斜上方分叉，同一张线性贴图兼作颜色细节和凹凸。
function leafSurface(rng: () => number) {
  const w = 192, h = 384
  const pixels = new Uint8Array(4 * w * h)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = 2 * i / (w - 1) - 1, x = Math.abs(u), v = j / (h - 1)
      const line = (v - 0.118 * x - 0.041 * x * x) * 23 + 0.6 * u + 0.24 * Math.cos(21 * v)
      const rib = Math.exp(-((x / (0.032 - 0.021 * v)) ** 2))
      const vein = Math.abs(Math.cos(Math.PI * line))
      const grey = 174 + 53 * rib + 43 * vein ** 16 + 8 * vein + 12 * rng()
      const k = (j * w + i) * 4
      pixels[k] = pixels[k + 1] = pixels[k + 2] = Math.min(255, grey)
      pixels[k + 3] = 255
    }
  }
  const map = new THREE.DataTexture(pixels, w, h)
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return new THREE.MeshStandardMaterial({
    map, bumpMap: map, bumpScale: 0.0011, side: THREE.DoubleSide,
    roughness: 0.38, vertexColors: true,
  })
}

function foliage(f: Furniture, earth: THREE.Material) {
  const wax = leafSurface(f.rng)
  const rib = new THREE.Color('#c6d481')
  const palettes = ['#48764b', '#386852', '#91af57', '#396953', '#467c53', '#61914c', '#43734b', '#34644b', '#527b42']
  leaves.forEach(([joint, tip, width, arch, roll], index) => {
    const start = new THREE.Vector3(...joint)
    const delta = new THREE.Vector3(...tip).sub(start)
    const root = new THREE.Vector3(joint[0] * 0.47, soilHeight - 0.015, joint[2] * 0.47)
    const tangent = delta.clone()
    tangent.y += arch * Math.PI
    const stem = new THREE.CubicBezierCurve3(root, root.clone().setY(soilHeight + 0.17),
      start.clone().addScaledVector(tangent.normalize(), -0.127), start)
    // 同一条叶柄从土下伸出，在连接处逐渐收细，自然接到叶脉。
    const stalk = new THREE.TubeGeometry(stem, 14, 0.011, 8)
    const { position, normal, uv } = stalk.attributes
    const base = new THREE.Color('#47572d'), top = new THREE.Color('#91a654')
    const p = new THREE.Vector3(), n = new THREE.Vector3()
    paint(stalk, (i, c) => {
      const t = uv.getX(i)
      p.fromBufferAttribute(position, i)
      if (t === 1) p.copy(start)
      else p.addScaledVector(n.fromBufferAttribute(normal, i), 0.003 - t * 0.009)
      position.setXYZ(i, p.x, p.y, p.z)
      c.lerpColors(base, top, t)
    })
    f.put(earth, stalk, zero)

    const blade = new THREE.PlaneGeometry(1, 1, 12, 24)
    const pts = blade.attributes.position
    const baseColor = new THREE.Color(palettes[index])
    const edge = new THREE.Vector3(), face = new THREE.Vector3(), point = new THREE.Vector3()
    paint(blade, (i, c) => {
      const u = blade.attributes.uv.getX(i) * 2 - 1
      const v = blade.attributes.uv.getY(i)
      const span = width * (0.018 + Math.sin(Math.PI * v ** 0.86) ** 0.67)
      tangent.copy(delta)
      tangent.y += arch * Math.PI * Math.cos(Math.PI * v)
      tangent.normalize()
      edge.set(delta.z, 0, -delta.x).normalize().applyAxisAngle(tangent, roll + 0.48 * (v - 0.5))
      face.crossVectors(tangent, edge)
      const fold = Math.abs(u) * 0.223 - u * u * 0.36 + u ** 4 * Math.sin(v * 21 + index) * 0.065
      point.copy(start).addScaledVector(delta, v).addScaledVector(edge, span * u).addScaledVector(face, span * fold)
      point.y += arch * Math.sin(Math.PI * v)
      pts.setXYZ(i, point.x, point.y, point.z)
      c.copy(baseColor).multiplyScalar(0.74 + 0.31 * v + 0.12 * u).lerp(rib, u === 0 ? 0.25 : 0)
    })
    blade.computeVertexNormals()
    f.put(wax, blade, zero)
  })
}

/** 暖白釉盆，立棱在口沿和底足处逐渐消隐。 */
export function windowPlant() {
  const f = new Furniture()
  const clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.29 })
  const earth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
  const profile = [
    [0, 0], [0.114, 0], [0.122, 0.007], [0.122, 0.022], [0.142, 0.029], [0.153, 0.053],
    [0.159, 0.086], [0.177, 0.298], [0.181, 0.342], [0.182, 0.359], [0.182, 0.375],
    [0.18, 0.381], [0.172, 0.384], [0.167, 0.379], [0.165, 0.374], [0.165, 0.341],
  ]
  const vessel = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 144)
  const p = vessel.attributes.position
  const ivory = new THREE.Color('#efe2ce'), underside = new THREE.Color('#836249')
  paint(vessel, (i, c) => {
    const y = p.getY(i), a = 2 * Math.PI * vessel.attributes.uv.getX(i)
    const thread = Math.cos(36 * a)
    const gain = 1 + (y >= 0.05 && y <= 0.346 ? 0.009 * thread : 0)
    p.setXYZ(i, gain * p.getX(i), y, gain * p.getZ(i))
    c.lerpColors(underside, ivory, THREE.MathUtils.smoothstep(y, 0.017, 0.06))
    if (i % profile.length === profile.length - 1) c.multiplyScalar(0.34)
  })
  vessel.computeVertexNormals()
  // 合上旋转体首尾的高光接缝，盆底轴心的退化三角形共用朝下的法线。
  const normals = vessel.attributes.normal
  const n = new THREE.Vector3()
  for (let i = 0; i < normals.count; i += profile.length) normals.setXYZ(i, 0, -1, 0)
  for (let i = 1; i < profile.length; i++) {
    const j = normals.count - profile.length + i
    n.fromBufferAttribute(normals, i).add(new THREE.Vector3().fromBufferAttribute(normals, j)).normalize()
    normals.setXYZ(i, n.x, n.y, n.z)
    normals.setXYZ(j, n.x, n.y, n.z)
  }
  f.put(clay, vessel, zero)
  f.rim(f.m.bronze, [0, 0.022, 0], 0.123, 0.002)
  // 盆沿、根部和土面凹处保留接触暗部，地面用房间已有的落地阴影。
  const soil = new THREE.RingGeometry(0, 0.1655, 48, 12).rotateX(-Math.PI / 2)
  paint(soil, (i, c) => {
    const pos = soil.attributes.position
    const r = Math.hypot(pos.getX(i), pos.getZ(i))
    const light = THREE.MathUtils.smoothstep(r, 0, 0.088) * (1 - THREE.MathUtils.smoothstep(r, 0.122, 0.165))
    pos.setY(i, 0.003 * light * (f.rng() - 0.5))
    c.set('#65422c').multiplyScalar((0.28 + 0.72 * light) * (0.74 + f.rng() * 0.46))
  })
  f.put(earth, soil, [0, soilHeight, 0])
  for (let i = 0; i < 84; i++) {
    const angle = i * 2.4, r = 0.154 * Math.sqrt(f.rng())
    const pebble = new THREE.IcosahedronGeometry(0.002 + 0.005 * f.rng(), 0).scale(1.36, 0.69, 1)
    paint(pebble, (_, c) => { c.set(i % 9 ? '#86603f' : '#c3a981').multiplyScalar(0.56 + f.rng() * 0.48) })
    f.put(earth, pebble, [r * Math.cos(angle), soilHeight, r * Math.sin(angle)], [0, angle, 0])
  }
  foliage(f, earth)
  return f.bake()
}
