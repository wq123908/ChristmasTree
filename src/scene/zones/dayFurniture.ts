import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createRng, fbm, makeCanvas, toTexture } from '../../textures/canvasKit'
import { getGlowTexture, getTextures } from '../assets'
import { getMaterials } from '../materials'

export type Position = [number, number, number]
type Angles = [number, number, number]
type Mat = THREE.Material

// 同一块浅色洞石用于岛台和洗手台。用不同尺度的扰动做石纹与孔隙。
function travertine() {
  const size = 384
  const { ctx, canvas } = makeCanvas(size, size)
  const data = ctx.createImageData(size, size)
  const rng = createRng(2301)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4
      const bend = fbm(x / 84, y / 52, 4, 74)
      const sediment = fbm(x / 128, y / 8 + 3.3 * bend, 3, 45)
      const pores = rng() > 0.99 ? rng() * 56 : 0
      const c = 232 + 22 * (0.6 - bend) + 27 * (0.5 - sediment) - pores + rng() * 5
      data.data.set([c, c - 13, c - 32, 255], k)
    }
  }
  ctx.putImageData(data, 0, 0)
  return toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
}

// 侧窗映在磨砂镜面上，仅模拟宽幅的明暗反射，不为卫生间另开反射相机。
function silverGlass() {
  const { ctx, canvas } = makeCanvas(256, 256)
  const grad = ctx.createLinearGradient(0, 20, 265, 110)
  grad.addColorStop(0, '#525860')
  grad.addColorStop(0.42, '#788383')
  grad.addColorStop(0.46, '#c0cdca')
  grad.addColorStop(0.58, '#b8cbd0')
  grad.addColorStop(0.59, '#869297')
  grad.addColorStop(0.82, '#979494')
  grad.addColorStop(1, '#575855')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  return toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
}

function makePalette() {
  const m = getMaterials()
  const t = getTextures()
  const stone = travertine()
  const std = (color: string, roughness = 0.62, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })
  return {
    ...m,
    walnut: new THREE.MeshStandardMaterial({ color: '#896047', map: t.woodVert.map, roughness: 0.52 }),
    limestone: new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 0.0015, roughness: 0.45 }),
    enamel: std('#dfd4bc', 0.48),
    sage: std('#59735f', 0.32),
    porcelain: std('#fff6e7', 0.20),
    bronze: std('#dda766', 0.32, 0.66),
    steel: std('#aea79c', 0.27, 0.74),
    obsidian: std('#161b21', 0.17, 0.32),
    amber: std('#894322', 0.17, 0.22),
    biscuit: std('#ba7840'),
    raspberry: std('#ac1521', 0.36),
    leaf: std('#336349', 0.54),
    leafTip: std('#74904e', 0.58),
    terra: std('#a74e37'),
    wick: glow(4, 1.88, 0.48),
    opal: glow(2.3, 1.53, 0.78),
    halo: new THREE.MeshBasicMaterial({
      map: getGlowTexture(), color: new THREE.Color(0.85, 0.43, 0.16), transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.48,
    }),
    shade: new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: '#25170e', transparent: true, depthWrite: false, opacity: 0.6 }),
    water: new THREE.MeshStandardMaterial({ color: '#badbd6', roughness: 0.19, transparent: true, opacity: 0.58, depthWrite: false }),
    mirror: new THREE.MeshBasicMaterial({ map: silverGlass(), color: '#cebfaa' }),
    glass: new THREE.MeshStandardMaterial({
      color: '#91bbbf', roughness: 0.18, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide,
    }),
  }
}

let palette: ReturnType<typeof makePalette> | undefined
const unitY = new THREE.Vector3(0, 1, 0)

/** 家具只在创建时拼装，按材质合批。各区和彩蛋独立，交互射线不会命中整个房间。 */
export class Furniture {
  readonly m = palette ??= makePalette()
  readonly rng = createRng(122519)
  private readonly parts = new Map<Mat, THREE.BufferGeometry[]>()

  put(mat: Mat, geo: THREE.BufferGeometry, p: Position, rotation?: Angles, scale?: Position) {
    if (scale) geo.scale(...scale)
    if (rotation) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)))
    geo.translate(...p)
    if (!geo.index) {
      const n = geo.getAttribute('position').count
      geo.setIndex(new THREE.BufferAttribute(Uint16Array.from({ length: n }, (_, i) => i), 1))
    }
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat)!.push(geo)
  }

  block(mat: Mat, p: Position, size: Position, edge = 0, rotation?: Angles) {
    this.put(mat, edge ? new RoundedBoxGeometry(...size, 1, edge) : new THREE.BoxGeometry(...size), p, rotation)
  }

  drum(mat: Mat, p: Position, radius: number, height: number, bottom = radius, rotation?: Angles) {
    this.put(mat, new THREE.CylinderGeometry(radius, bottom, height, radius < 0.04 ? 10 : 32), p, rotation)
  }

  oval(mat: Mat, p: Position, radii: Position, rotation?: Angles) {
    const small = Math.max(...radii) < 0.04
    this.put(mat, new THREE.SphereGeometry(1, small ? 8 : 24, small ? 5 : 12), p, rotation, radii)
  }

  lathe(mat: Mat, p: Position, profile: [number, number][], scale?: Position) {
    const path = profile.map(([r, y]) => new THREE.Vector2(r, y))
    this.put(mat, new THREE.LatheGeometry(path, 48), p, undefined, scale)
  }

  rim(mat: Mat, p: Position, radius: number, wire: number, rotation: Angles = [Math.PI / 2, 0, 0]) {
    this.put(mat, new THREE.TorusGeometry(radius, wire, 6, 36), p, rotation)
  }

  rod(mat: Mat, a: Position, b: Position, radius: number, bottom = radius) {
    const start = new THREE.Vector3(...a)
    const end = new THREE.Vector3(...b)
    const axis = end.clone().sub(start)
    const geo = new THREE.CylinderGeometry(radius, bottom, axis.length(), 10)
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(unitY, axis.normalize()))
    this.put(mat, geo, start.lerp(end, 0.5).toArray())
  }

  pipe(mat: Mat, line: Position[], radius: number) {
    const curve = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p)))
    this.put(mat, new THREE.TubeGeometry(curve, line.length * 4, radius, 8), [0, 0, 0])
  }

  wash(mat: Mat, p: Position, width: number, height: number, flat = true) {
    this.put(mat, new THREE.PlaneGeometry(width, height), p, flat ? [-Math.PI / 2, 0, 0] : undefined)
  }

  bake() {
    return Array.from(this.parts, ([material, parts]) => {
      const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts)
      geometry.computeBoundingSphere()
      return { geometry, material }
    })
  }

  // 对折的叶脉、微垂的叶尖和长短不同的叶柄。
  sprig([x, y, z]: Position, length: number, angle: number, lift: number, width: number, bright = false) {
    const c = Math.cos(angle), s = Math.sin(angle)
    const blade = new THREE.PlaneGeometry(1, 1, 2, 6)
    const pos = blade.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const t = Math.floor(i / 3) / 6
      const across = i % 3 - 1
      const w = Math.sin(t * Math.PI) * width
      const u = across * w
      const r = length * Math.cos(lift) * t
      const h = length * (Math.sin(lift) * t + 0.22 * Math.sin(Math.PI * t)) - Math.abs(u) * 0.36
      pos.setXYZ(i, c * r + s * u, h, s * r - c * u)
    }
    blade.computeVertexNormals()
    const mat = bright ? this.m.leafTip : this.m.leaf
    mat.side = THREE.DoubleSide
    this.put(mat, blade, [x, y, z])
  }

  plant([x, y, z]: Position, r: number, height: number, pot: Mat = this.m.enamel) {
    const { m, rng } = this
    const h = r * 1.62
    this.wash(m.shade, [x, y + 0.003, z], 4 * r, 4 * r)
    this.drum(pot, [x, y + h / 2, z], r, h, r * 0.75)
    this.rim(pot, [x, y + h, z], r, r * 0.05)
    this.drum(m.woodDark, [x, y + h, z], 0.94 * r, 0.004)
    const crown = height - h
    for (let i = 0; i < 15; i++) {
      const angle = i * 2.4 + rng() * 0.4
      const slope = 0.05 + i / 16
      const dx = r * Math.cos(angle), dz = r * Math.sin(angle)
      const base: Position = [x + dx * 0.65, y + h + slope * crown * 0.6, z + dz * 0.65]
      this.rod(m.leaf, [x + dx * 0.27, y + h, z + dz * 0.27], base, r * 0.014)
      this.sprig(base, Math.min(1.65 * r, crown * 0.72) * (0.65 + 0.45 * rng()), angle, slope * 1.45 - 0.24, r * (0.23 + rng() * 0.12), i % 4 === 0)
    }
  }
}
