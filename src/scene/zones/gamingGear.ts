import * as THREE from 'three'
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import { getGlowTexture, getTextures } from '../assets'
import { BedroomSet } from './bedroomSet'
import { keyboard } from './gamingKeys'
import { fanHeights, towerPose, deskCenter } from './gamingMotion'

export type XYZ = [number, number, number]
type Mat = THREE.Material
const half = Math.PI / 2
const axisZ: XYZ = [half, 0, 0]
const axisX: XYZ = [0, 0, half]
const zero: XYZ = [0, 0, 0]

function finishes() {
  const soft = (color: string) => new THREE.MeshBasicMaterial({
    map: getGlowTexture(), color, opacity: 0.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  const upholstery = (color: string) => new THREE.MeshStandardMaterial({
    color, roughness: 0.55, bumpMap: getTextures().knitFine.bumpMap, bumpScale: 0.0016, side: THREE.DoubleSide,
  })
  return {
    ice: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.26, 1.9, 3.7) }),
    iris: new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 0.61, 3.6) }),
    snow: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.49, 2.22) }),
    blue: soft('#379fff'), violet: soft('#ad57ff'),
    graphite: new THREE.MeshStandardMaterial({ color: '#222736', roughness: 0.35, metalness: 0.41 }),
    coal: new THREE.MeshStandardMaterial({ color: '#090c15', roughness: 0.69 }),
    steel: new THREE.MeshStandardMaterial({ color: '#a1a8b4', roughness: 0.32, metalness: 0.78 }),
    shell: new THREE.MeshStandardMaterial({ color: '#eeebe5', roughness: 0.33 }),
    leather: upholstery('#262e42'), cream: upholstery('#c2bdc6'),
    tempered: new THREE.MeshStandardMaterial({
      color: '#8d9ccc', metalness: 0.44, roughness: 0.12, envMapIntensity: 1.6, transparent: true, opacity: 0.19,
      depthWrite: false, side: THREE.DoubleSide,
    }),
  }
}
let palette: ReturnType<typeof finishes> | undefined

export function tile(geometry: THREE.BufferGeometry, slot: number, count: number) {
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, (slot + 0.006 + uv.getX(i) * 0.988) / count)
  return geometry
}

/** 以桌面、机箱或椅脚为局部原点建模，最终都合并到同一房间坐标系。 */
export class Gear extends BedroomSet {
  readonly g = (palette ??= finishes())
  private world = new THREE.Matrix4()

  place(p: XYZ, yaw = 0) {
    this.world.makeRotationY(yaw).setPosition(...p)
  }

  override add(geometry: THREE.BufferGeometry, material: Mat, position: XYZ, rotation: XYZ = zero) {
    if (rotation !== zero) geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)))
    geometry.translate(...position).applyMatrix4(this.world)
    super.add(geometry, material, zero)
  }

  cable(material: Mat, radius: number, points: XYZ[], segments = 18) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    this.add(new THREE.TubeGeometry(curve, segments, radius, 6), material, zero)
  }

  ring(material: Mat, center: XYZ, radius: number, tube: number, rotation: XYZ = zero) {
    this.add(new THREE.TorusGeometry(radius, tube, 6, 32), material, center, rotation)
  }
}

function tower(s: Gear, d: number) {
  const { g } = s
  const light = d < 0 ? g.ice : g.iris
  const finish = d < 0 ? g.graphite : g.shell
  const { position, yaw } = towerPose(d)
  s.place(position, yaw)
  s.shadow(0, 0, 0.77, 0.51, 0.002)
  // 机箱长侧面对相机，前后透明盖板，冷排与电源舱分离。
  s.box(finish, [0, 0.032, 0], [0.457, 0.04, 0.252], 0.008)
  s.box(finish, [0, 0.501, 0], [0.457, 0.019, 0.252], 0.006)
  s.box(finish, [0, 0.267, -0.118], [0.457, 0.46, 0.016])
  s.box(finish, [-d * 0.222, 0.267, 0], [0.012, 0.46, 0.252])
  s.panel(g.tempered, [0, 0.271, 0.126], 0.457, 0.44)
  s.panel(g.tempered, [d * 0.227, 0.271, 0], 0.252, 0.44, [0, half, 0])
  for (const side of [-1, 1]) {
    s.box(g.coal, [0.17 * side, 0.007, 0], [0.041, 0.014, 0.2])
    s.box(finish, [0.222 * side, 0.274, 0.121], [0.012, 0.454, 0.011])
    for (const y of [0.056, 0.478]) s.cylinder(g.steel, [side * 0.209, y, 0.129], 0.005, 0.004, 0.005, axisZ)
  }
  s.box(finish, [0, 0.081, 0], [0.439, 0.078, 0.238], 0.004)
  s.box(light, [0, 0.103, 0.121], [0.412, 0.004, 0.002])
  s.box(g.coal, [-d * 0.058, 0.285, -0.086], [0.28, 0.287, 0.025])
  for (let i = 0; i < 9; i++) {
    s.box(g.steel, [-d * (0.158 - 0.009 * i), 0.341, -0.062], [0.004, 0.132, 0.021])
  }
  for (let i = 0; i < 3; i++) {
    s.box(light, [d * (0.016 + i * 0.017), 0.337, -0.044], [0.008, 0.128, 0.009])
  }
  // 显卡的散热鳍片、灯带与编织供电线
  s.box(g.graphite, [-d * 0.052, 0.201, 0], [0.307, 0.06, 0.162], 0.005)
  for (let i = 0; i < 24; i++) s.box(g.steel, [-d * 0.052 - 0.115 + i * 0.01, 0.196, 0.082], [0.003, 0.026, 0.004])
  s.box(light, [-d * 0.052, 0.221, 0.082], [0.273, 0.003, 0.003])
  for (const x of [0.011, 0.021, 0.031, 0.041]) {
    s.cable(g.coal, 0.004, [[x, 0.199, 0.068], [x, 0.184, 0.106], [x, 0.153, 0.098], [x, 0.11, 0.046]], 9)
  }
  s.cylinder(g.steel, [-d * 0.049, 0.347, -0.045], 0.045, 0.054, 0.045, axisZ)
  s.ring(light, [-d * 0.049, 0.347, -0.014], 0.035, 0.005)
  for (const x of [-0.01, 0.01]) {
    s.cable(g.coal, 0.0075, [[x - d * 0.048, 0.339, -0.042], [x - d * 0.085, 0.282, 0.032],
      [x - d * 0.153, 0.314, 0.055], [x - d * 0.135, 0.461, -0.035]])
  }
  // 冷排避开第三支风扇，叶轮与外框共用坐标和转轴。
  s.box(g.graphite, [-0.066 * d, 0.458, 0], [0.288, 0.032, 0.19], 0.004)
  for (let i = 0; i < 26; i++) {
    s.box(g.steel, [d * (i * 0.01 - 0.19), 0.458, 0.095], [0.002, 0.016, 0.002])
  }
  for (const y of fanHeights) {
    const x = d * 0.148
    s.box(g.coal, [x, y, -0.062], [0.12, 0.119, 0.033], 0.008)
    s.ring(g.graphite, [x, y, -0.034], 0.054, 0.007)
    s.ring(light, [x, y, -0.024], 0.052, 0.0038)
    s.ring(g.steel, [x, y, -0.023], 0.046, 0.0013)
    s.cylinder(finish, [x, y, -0.031], 0.014, 0.021, 0.014, axisZ)
    s.ring(light, [x, y, -0.02], 0.011, 0.001)
    s.cylinder(g.steel, [x, y, -0.02], 0.005, 0.002, 0.005, axisZ)
    s.panel(d < 0 ? g.blue : g.violet, [x, y, 0.001], 0.174, 0.174)
  }
}

function workstation(s: Gear, d: number) {
  const { g } = s
  const light = d < 0 ? g.ice : g.iris
  const finish = d < 0 ? g.graphite : g.shell
  s.place(deskCenter(d))
  s.box(g.graphite, [0, 0.008, -0.082], [0.29, 0.016, 0.23], 0.008)
  s.box(g.steel, [0, 0.254, -0.117], [0.051, 0.495, 0.041], 0.012)
  s.box(g.graphite, [0, 0.46, -0.065], [0.093, 0.114, 0.116], 0.015)
  s.cable(g.coal, 0.006, [[0.18 * d, 0.31, -0.027], [0.121 * d, 0.186, -0.074], [0.221 * d, 0.044, -0.22], [0.69 * d, 0.048, -0.235]])
  s.box(g.coal, [0, 0.475, -0.022], [0.877, 0.451, 0.046], 0.015)
  s.box(g.steel, [0, 0.252, 0.001], [0.862, 0.004, 0.006])
  s.box(light, [0.393, 0.258, 0.002], [0.014, 0.002, 0.004])
  s.box(g.graphite, [0, 0.714, 0.002], [0.453, 0.026, 0.033], 0.012)
  s.box(g.snow, [0, 0.703, 0.015], [0.407, 0.004, 0.011])
  s.panel(d < 0 ? g.blue : g.violet, [0, 0.49, -0.34], 1.47, 1.16)
  // 机械键盘、鼠标与桌垫
  s.box(light, [0, 0.004, 0.295], [0.836, 0.005, 0.308], 0.002)
  s.box(g.leather, [0, 0.008, 0.295], [0.832, 0.006, 0.303], 0.003)
  s.box(finish, [-0.079, 0.022, 0.273], [0.365, 0.024, 0.137], 0.007)
  s.box(light, [-0.079, 0.035, 0.273], [0.344, 0.003, 0.12])
  keyboard(s, d)
  s.ellipse(finish, [0.252, 0.029, 0.302], [0.039, 0.025, 0.061])
  s.box(light, [0.252, 0.052, 0.282], [0.005, 0.005, 0.016])
  // 头梁和独立耳罩挂在外侧耳机架上
  const x = d * 0.54
  s.cylinder(g.graphite, [x, 0.009, 0.227], 0.084, 0.018)
  s.cylinder(g.steel, [x, 0.158, 0.204], 0.008, 0.301)
  s.cylinder(g.graphite, [x, 0.304, 0.23], 0.012, 0.081, 0.012, axisZ)
  s.add(new THREE.TorusGeometry(0.093, 0.012, 8, 28, Math.PI), finish, [x, 0.224, 0.252])
  for (const side of [-1, 1]) {
    const px = x + side * 0.087
    s.cylinder(finish, [px, 0.196, 0.252], 0.052, 0.041, 0.052, axisX)
    s.ring(g.coal, [px - side * 0.021, 0.196, 0.252], 0.039, 0.014, [0, half, 0])
    s.ring(light, [px + side * 0.022, 0.196, 0.252], 0.036, 0.003, [0, half, 0])
  }
}

function chair(s: Gear, d: number) {
  const { g } = s
  const accent = d < 0 ? g.ice : g.iris
  const trim = d < 0 ? g.leather : g.cream
  s.place([-6.56 + 1.46 * d, 0.014, 0.44], d * 0.86)
  s.shadow(0, 0, 1.25, 1.25)
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5
    const x = Math.cos(a), z = Math.sin(a)
    s.cable(g.graphite, 0.021, [[0, 0.158, 0], [x * 0.22, 0.125, z * 0.22], [x * 0.336, 0.085, z * 0.336]], 7)
    s.cylinder(g.steel, [x * 0.336, 0.072, z * 0.336], 0.012, 0.042)
    for (const dx of [-0.014, 0.014]) {
      s.cylinder(g.coal, [x * 0.336 + dx, 0.033, z * 0.336], 0.033, 0.022, 0.033, axisX)
    }
  }
  s.cylinder(g.graphite, [0, 0.236, 0], 0.053, 0.206, 0.042)
  s.cylinder(g.steel, [0, 0.363, 0], 0.031, 0.107)
  s.box(g.coal, [0, 0.418, 0], [0.402, 0.073, 0.364], 0.026)
  s.box(trim, [0, 0.494, 0], [0.532, 0.121, 0.507], 0.06)
  s.ellipse(g.leather, [0, 0.538, -0.013], [0.225, 0.046, 0.242])
  // 靠背曲面在肩部展开，在颈部收窄；外沿缝线随曲面走。
  function profile(u: number, v: number, side: number): XYZ {
    const x = u * (0.227 + 0.061 * Math.sin(v * Math.PI) - 0.077 * THREE.MathUtils.smoothstep(v, 0.63, 0.9))
    const y = 0.493 + 0.837 * v - 0.044 * u * u * v
    const z = 0.188 + 0.169 * v - 0.125 * u * u * (1 - 0.6 * v)
    return [x, y, z + side * (0.031 + (1 - u * u) * 0.026)]
  }
  for (const side of [-1, 1]) {
    s.add(new ParametricGeometry((u, v, p) => p.set(...profile(u * 2 - 1, v, side)), 22, 22), side < 0 ? g.leather : trim, zero)
    const seam = (a: number, b: number) => Array.from({ length: 19 }, (_, k) => profile(a * side, k / 18, b))
    s.cable(trim, 0.043, seam(1, 0), 22)
    s.cable(s.m.piping, 0.003, seam(0.78, 1.04), 22)
    s.cable(accent, 0.003, seam(0.98, 1.38), 22)
    s.cable(g.graphite, 0.021, [[0.205 * side, 0.451, 0], [0.315 * side, 0.478, 0], [0.315 * side, 0.692, -0.018]], 10)
    s.box(g.coal, [side * 0.315, 0.713, -0.018], [0.09, 0.049, 0.262], 0.023)
    s.ellipse(trim, [side * 0.236, 0.559, 0.004], [0.046, 0.064, 0.232])
  }
  s.add(new ParametricGeometry((u, v, p) => p.set(...profile(u * 2 - 1, 1, 1 - v * 2)), 22, 1), trim, zero)
  s.box(trim, [0, 1.238, 0.305], [0.368, 0.189, 0.146], 0.071, [0.188, 0, 0])
  s.ellipse(g.leather, [0, 1.219, 0.232], [0.156, 0.094, 0.063])
  s.ellipse(trim, [0, 0.733, 0.119], [0.189, 0.111, 0.058])
  s.cable(s.m.piping, 0.004, [[-0.032, 1.254, 0.382], [0, 1.229, 0.381], [0.032, 1.254, 0.382]], 9)
}

export function gamingEquipment(s: Gear) {
  for (const d of [-1, 1]) {
    tower(s, d)
    workstation(s, d)
    chair(s, d)
  }
  s.place(zero)
}
