import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { getGlowTexture, getTextures } from '../assets'
import { getMaterials } from '../materials'
import { bedroomPrint } from './bedroomArt'

type Point = [number, number, number]
type Material = THREE.Material
const origin: Point = [0, 0, 0]
const horizontal: Point = [-Math.PI / 2, 0, 0]

function finishes() {
  const t = getTextures()
  const woven = (color: string, chunky = false) => {
    const texture = chunky ? t.knit : t.knitFine
    return new THREE.MeshStandardMaterial({
      color, map: texture.map, bumpMap: texture.bumpMap, bumpScale: chunky ? 0.003 : 0.0012,
      roughness: 0.96, side: THREE.DoubleSide,
    })
  }
  return {
    ...getMaterials(),
    oak: new THREE.MeshStandardMaterial({ map: t.woodVert.map, color: '#a27a5b', roughness: 0.53 }),
    marble: new THREE.MeshStandardMaterial({ color: '#f1dfc8', map: t.wall.map, roughness: 0.35 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#dfac6d', metalness: 0.72, roughness: 0.36 }),
    glass: new THREE.MeshStandardMaterial({ color: '#524a44', metalness: 0.87, roughness: 0.12 }),
    linen: woven('#fffbf3'), sand: woven('#c6ac92'), ink: woven('#324e5a', true),
    olive: woven('#73704e', true), sienna: woven('#b96449', true),
    piping: new THREE.MeshStandardMaterial({ color: '#e2c9a6', roughness: 0.94 }),
    opal: new THREE.MeshStandardMaterial({ color: '#fff4e6', emissive: new THREE.Color(1.68, 0.97, 0.4), roughness: 0.44 }),
    led: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.44, 0.54) }),
    soft: new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: '#ffc17e', opacity: 0.36, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    contact: new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: '#150c08', transparent: true, opacity: 0.72, depthWrite: false }),
    dusk: new THREE.MeshStandardMaterial({ map: bedroomPrint(true), roughness: 0.92 }),
    dawn: new THREE.MeshStandardMaterial({ map: bedroomPrint(false), roughness: 0.92 }),
  }
}

let palette: ReturnType<typeof finishes> | undefined

/** 静态家具按房间和材质合并，凹槽、缝边、灯具等细部不另占绘制批次。 */
export class BedroomSet {
  readonly m = (palette ??= finishes())
  private parts = new Map<Material, THREE.BufferGeometry[]>()

  add(geometry: THREE.BufferGeometry, material: Material, position: Point, rotation: Point = origin) {
    if (rotation !== origin) geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)))
    geometry.translate(...position)
    if (!this.parts.has(material)) this.parts.set(material, [])
    this.parts.get(material)!.push(geometry)
  }

  box(material: Material, position: Point, dimensions: Point, radius = 0, rotation: Point = origin) {
    const geometry = radius > 0
      ? new RoundedBoxGeometry(...dimensions, radius > 0.036 ? 2 : 1, radius)
      : new THREE.BoxGeometry(...dimensions)
    this.add(geometry, material, position, rotation)
  }

  cylinder(material: Material, position: Point, radius: number, height: number, top = radius, rotation: Point = origin) {
    this.add(new THREE.CylinderGeometry(top, radius, height, radius < 0.03 ? 8 : 28), material, position, rotation)
  }

  ellipse(material: Material, position: Point, radii: Point, rotation: Point = origin) {
    this.add(new THREE.SphereGeometry(1, 20, 14).scale(...radii), material, position, rotation)
  }

  panel(material: Material, position: Point, w: number, h: number, rotation: Point = origin) {
    this.add(new THREE.PlaneGeometry(w, h), material, position, rotation)
  }

  shadow(x: number, z: number, w: number, d: number, y = 0.005) {
    this.panel(this.m.contact, [x, y, z], w, d, horizontal)
  }

  merge() {
    return Array.from(this.parts, ([material, parts]) => {
      for (const part of parts) {
        if (!part.index) part.setIndex(Array.from({ length: part.attributes.position.count }, (_, i) => i))
      }
      const geometry = mergeGeometries(parts)
      return { material, geometry }
    })
  }
}

/** 两片鼓起的布面沿枕边收紧，四角保留短小的压褶。 */
export function pillow(set: BedroomSet, x: number, z: number, w: number, h: number, color: Material, tilt: number, yaw: number) {
  const center: Point = [x, 0.55 + h * 0.46, z]
  const rotation: Point = [tilt, yaw, yaw * 0.34]
  function edge(u: number, v: number, p: THREE.Vector3) {
    const a = 2 * u - 1
    const b = 2 * v - 1
    const depth = Math.max(0, (1 - a * a) * (1 - b * b)) ** 0.46
    const wrinkle = (1 - depth) * Math.sin(16 * a + 3 * b) * Math.cos(11 * b + 2 * a)
    return p.set(a * w * 0.5 * (0.95 + 0.05 * b * b), b * h * 0.5 * (0.94 + 0.06 * a * a),
      depth * (0.112 + 0.036 * wrinkle) + 0.006 * Math.sin(7 * b))
  }
  for (const face of [1, -1]) {
    set.add(new ParametricGeometry((u, v, p) => {
      edge(u, v, p)
      if (face < 0) p.z = -p.z + 0.012 * Math.sin(7 * (2 * v - 1))
    }, 26, 16), color, center, rotation)
  }
  const points: THREE.Vector3[] = []
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 10; k++) {
      const t = k / 10
      points.push(edge([t, 1, 1 - t, 0][side], [0, t, 1, 1 - t][side], new THREE.Vector3()))
    }
  }
  set.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 64, 0.005, 5, true), set.m.piping, center, rotation)
}

/** 被面两侧和床尾沿床垫圆角自然垂下，窄毯与滚边复用同一条形变曲线。 */
function linen(set: BedroomSet, x: number, z: number, width: number, throwColor: Material) {
  const half = width / 2
  const at = (u: number, v: number, p: THREE.Vector3, runner: boolean) => {
    const a = (2 * u - 1) * (half + (runner ? 0.39 : 0.29))
    const b = runner ? 1.43 + 0.48 * (1 - v) + 0.032 * a : 0.51 + 1.88 * (1 - v)
    const sx = Math.max(0, Math.abs(a) - half + 0.057)
    const sz = Math.max(0, b - 2.03)
    const drape = Math.hypot(sx, sz)
    const fold = Math.sin(12 * a + 4 * b) + 0.48 * Math.cos(16 * b - 5 * a) + 0.28 * Math.sin(20 * a + 17 * b)
    const over = 1 - Math.exp(-9 * drape)
    const hem = runner ? 0.025 + 0.011 * Math.cos(6 * a + 18 * b) : 0.048 * Math.exp(-((b - 0.64) ** 2) * 70)
    const y = 0.609 + hem + 0.012 * fold - drape + 0.095 * over
    return p.set(
      a + Math.sign(a) * (0.108 * (1 - Math.exp(-14 * sx)) - sx + over * 0.018 * fold + (runner ? over * 0.024 : 0)),
      y, b + 0.104 * (1 - Math.exp(-15 * sz)) - sz + over * 0.012 * fold,
    )
  }
  for (const runner of [false, true]) {
    const geometry = new ParametricGeometry((u, v, p) => at(u, v, p, runner), 60, runner ? 16 : 44)
    set.add(geometry, runner ? throwColor : set.m.linen, [x, 0, z])
    for (const v of runner ? [0.05, 0.092, 0.95] : [0.97, 0.86]) {
      const path = Array.from({ length: 61 }, (_, i) => at(i / 60, v, new THREE.Vector3(), runner))
      set.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 76, 0.004, 5), set.m.piping, [x, 0, z])
    }
  }
}

export function makeBed(set: BedroomSet, x: number, z: number, width: number, color: Material) {
  const m = set.m
  const rugW = width + 1.25
  set.box(m.sand, [x, 0.014, z + 1.52], [rugW, 0.026, 2.4], 0.012)
  for (const d of [-1, 1]) {
    set.box(m.piping, [x + d * (rugW / 2 - 0.08), 0.028, z + 1.52], [0.014, 0.002, 2.24])
    set.box(m.piping, [x, 0.028, z + 1.52 + d * 1.12], [rugW - 0.146, 0.002, 0.014])
  }
  set.shadow(x, z + 1.05, width * 1.8, 3.8, 0.03)
  set.box(m.woodDark, [x, 0.104, z + 1.06], [width - 0.21, 0.17, 1.88], 0.025)
  set.box(m.led, [x, 0.137, z + 1.995], [width - 0.24, 0.012, 0.02])
  set.box(m.sand, [x, 0.254, z + 1.045], [width + 0.074, 0.205, 2.15], 0.066)
  set.box(m.linen, [x, 0.449, z + 1.034], [width, 0.201, 2.078], 0.072)
  for (const side of [-1, 1]) {
    pillow(set, x + side * width * 0.238, z + 0.25, width * 0.467, 0.55, m.linen, -0.27, -side * 0.064)
  }
  pillow(set, x - width * 0.12, z + 0.484, width * 0.42, 0.34, color, -0.29, -0.084)
  linen(set, x, z, width, color)
}
