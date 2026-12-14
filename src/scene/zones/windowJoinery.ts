import * as THREE from 'three'
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import { makeCanvas, toTexture } from '../../textures/canvasKit'
import { getTextures } from '../assets'
import { BedroomSet, pillow } from './bedroomSet'

type XYZ = [number, number, number]
const origin: XYZ = [0, 0, 0]
const horizontal: XYZ = [Math.PI / 2, 0, 0]

function finishes() {
  const t = getTextures()
  const cloth = (color: string, textile = t.knitFine) => new THREE.MeshStandardMaterial({
    color, map: textile.map, bumpMap: textile.bumpMap, bumpScale: 0.0016, roughness: 0.92, side: THREE.DoubleSide,
  })
  const veneer = (color: string) => new THREE.MeshStandardMaterial({
    color, map: t.wood.map, bumpMap: t.wood.bumpMap, bumpScale: 0.0006, roughness: 0.42,
  })
  return {
    walnut: veneer('#986444'), espresso: veneer('#513730'),
    bouclé: cloth('#f7ead6'), garnet: cloth('#a6423d', t.knit), moss: cloth('#43625b', t.knit),
    biscuit: cloth('#d9af7d', t.knit), linen: cloth('#f2d8c3', t.knit),
    paper: new THREE.MeshStandardMaterial({ map: t.paper.map, roughness: 0.83, side: THREE.DoubleSide }),
    leaf: new THREE.MeshStandardMaterial({ color: '#447455', roughness: 0.56, side: THREE.DoubleSide }),
  }
}
let palette: ReturnType<typeof finishes> | undefined

class Joinery extends BedroomSet {
  readonly f = (palette ??= finishes())

  seam(m: THREE.Material, r: number, points: XYZ[], center: XYZ = origin, rotation: XYZ = origin, loop = false) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), loop)
    this.add(new THREE.TubeGeometry(curve, points.length * 2, r, 5, loop), m, center, rotation)
  }

  leg(bottom: XYZ, top: XYZ, r0: number, r1: number, material: THREE.Material) {
    const a = new THREE.Vector3(...bottom)
    const b = new THREE.Vector3(...top)
    const axis = b.clone().sub(a)
    const geometry = new THREE.CylinderGeometry(r1, r0, axis.length(), 12)
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()))
    this.add(geometry, material, a.lerp(b, 0.5).toArray())
  }
}

function chair(s: Joinery) {
  const { f, m } = s
  const center: XYZ = [-2.9, 0, -2.35]
  s.shadow(center[0], center[2], 1.08, 1.01)
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const base: XYZ = [-2.9 + x * 0.205, 0.032, -2.35 + z * 0.207]
    s.leg(base, [-2.9 + x * 0.163, 0.449, -2.35 + z * 0.141], 0.014, 0.023, f.espresso)
    s.cylinder(m.bronze, [base[0], 0.018, base[2]], 0.014, 0.036, 0.015)
  }
  s.box(f.walnut, [-2.9, 0.422, -2.35], [0.455, 0.045, 0.424], 0.022)
  s.box(f.bouclé, [-2.9, 0.479, -2.365], [0.491, 0.095, 0.433], 0.046)
  s.ellipse(f.bouclé, [-2.9, 0.518, -2.365], [0.22, 0.019, 0.192])
  // 环抱式靠背的上沿在扶手处降低，木外壳与内衬共享弧线。
  const arc = (u: number, v: number, outside: number): XYZ => {
    const a = (u - 0.5) * 3.83
    const h = 0.277 + 0.167 * Math.cos(a) - 0.064 * Math.abs(2 * u - 1) ** 12
    const offset = 0.014 * outside + 0.018 * v
    return [(0.242 + offset) * Math.sin(a), 0.431 + h * v, (0.185 + offset + 0.032 * v) * Math.cos(a)]
  }
  for (const d of [-1, 1]) {
    s.add(new ParametricGeometry((u, v, p) => p.set(...arc(u, v, d)), 34, 6), d > 0 ? f.walnut : f.bouclé, center)
    const end = d > 0 ? 1 : 0
    s.seam(f.bouclé, 0.017, [arc(end, 0, 0), arc(end, 0.5, 0), arc(end, 1, 0)], center)
  }
  const hem = (v: number, d: number) => Array.from({ length: 37 }, (_, i) => arc(i / 36, v, d))
  s.seam(f.bouclé, 0.016, hem(1, 0), center)
  s.seam(f.walnut, 0.015, hem(0, 0), center)
  s.seam(m.bronze, 0.0022, hem(0.926, 1.02), center)
}

function journalMap() {
  const { canvas, ctx } = makeCanvas(1024, 700)
  ctx.fillStyle = '#ffefcf'
  ctx.fillRect(0, 0, 1024, 700)
  ctx.strokeStyle = '#bca88866'
  for (let y = 142; y < 680; y += 49) {
    ctx.beginPath()
    ctx.moveTo(42, y)
    ctx.lineTo(982, y)
    ctx.stroke()
  }
  ctx.fillStyle = '#733328'
  ctx.font = 'italic 46px Georgia, serif'
  ctx.fillText('2019.12.25', 71, 111)
  ctx.fillText('2026.12.25', 576, 111)
  ctx.font = '38px KaiTi, serif'
  for (const [i, line] of ['从这一天起，', '圣诞节有了', '另一个名字。'].entries()) ctx.fillText(line, 78, 228 + i * 49)
  ctx.fillText('七周年快乐。', 576, 228)
  ctx.fillText('想给你一个家。', 576, 326)
  ctx.lineWidth = 4
  ctx.strokeStyle = '#a15444'
  ctx.beginPath()
  ctx.moveTo(155, 514)
  ctx.lineTo(267, 425)
  ctx.lineTo(375, 514)
  ctx.moveTo(182, 497)
  ctx.lineTo(182, 604)
  ctx.lineTo(351, 604)
  ctx.lineTo(351, 497)
  ctx.stroke()
  ctx.strokeRect(247, 534, 44, 68)
  const shade = ctx.createLinearGradient(451, 0, 574, 0)
  shade.addColorStop(0, 'transparent')
  shade.addColorStop(0.5, '#6737155c')
  shade.addColorStop(1, 'transparent')
  ctx.fillStyle = shade
  ctx.fillRect(451, 0, 123, 700)
  return toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
}

function journal(s: Joinery) {
  const { f, m } = s
  const rotation: XYZ = [0, 0.12, 0]
  const center: XYZ = [-2.92, 0.76, -3.06]
  s.box(f.garnet, [-2.92, 0.765, -3.06], [0.436, 0.008, 0.297], 0.004, rotation)
  s.box(f.paper, [-2.92, 0.774, -3.06], [0.419, 0.011, 0.28], 0.004, rotation)
  const print = new THREE.MeshStandardMaterial({ map: journalMap(), roughness: 0.89, side: THREE.DoubleSide })
  s.add(new ParametricGeometry((u, v, p) => {
    const x = 2 * u - 1
    p.set(0.211 * x, 0.02 + 0.015 * Math.sin(Math.abs(x) * Math.PI) ** 0.8, 0.14 - 0.28 * v)
  }, 36, 3), print, center, rotation)
  s.seam(f.garnet, 0.003, [[0, 0.021, -0.13], [0, 0.021, 0.132], [0, 0.006, 0.153], [-0.023, 0.003, 0.191]], center, rotation)
  s.leg([-2.788, 0.796, -3.12], [-2.843, 0.797, -2.979], 0.005, 0.005, f.espresso)
  s.leg([-2.839, 0.797, -2.989], [-2.85, 0.797, -2.961], 0.005, 0.0007, m.bronze)
  s.leg([-2.785, 0.796, -3.128], [-2.803, 0.796, -3.082], 0.006, 0.006, m.bronze)
}

export function writingDesk() {
  const s = new Joinery()
  const { f, m } = s
  s.shadow(-2.9, -3.055, 2.26, 1.22)
  s.box(f.walnut, [-2.9, 0.735, -3.074], [1.5, 0.05, 0.596], 0.024)
  s.box(m.bronze, [-2.9, 0.709, -3.074], [1.467, 0.006, 0.565], 0.003)
  s.box(f.espresso, [-2.9, 0.668, -3.074], [1.375, 0.081, 0.533], 0.014)
  for (const d of [-1, 1]) {
    const x = -2.9 + d * 0.299
    s.box(f.walnut, [x, 0.668, -2.8], [0.592, 0.074, 0.019], 0.007)
    s.box(m.bronze, [x, 0.672, -2.784], [0.141, 0.007, 0.017], 0.003)
    for (const side of [-1, 1]) {
      const foot: XYZ = [-2.9 + d * 0.696, 0.05, -3.074 + side * 0.241]
      s.cylinder(m.bronze, [foot[0], 0.026, foot[2]], 0.017, 0.052, 0.019)
      s.leg(foot, [-2.9 + d * 0.643, 0.675, -3.074 + side * 0.19], 0.018, 0.033, f.espresso)
    }
  }
  chair(s)
  journal(s)
  // 喇叭形陶瓷底座、拉丝铜灯杆和灯罩包边
  const lamp: XYZ = [-3.38, 0.76, -3.2]
  const lathe = [[0, 0.003], [0.082, 0.003], [0.085, 0.014], [0.08, 0.024], [0.047, 0.038], [0.023, 0.068], [0.012, 0.146], [0, 0.147]]
  s.add(new THREE.LatheGeometry(lathe.map(([r, y]) => new THREE.Vector2(r, y)), 32), m.ceramic, lamp)
  s.cylinder(m.bronze, [-3.38, 1.067, -3.2], 0.007, 0.363)
  for (const [y, r] of [[0.768, 0.085], [0.909, 0.013], [1.075, 0.14], [1.245, 0.077]]) {
    s.add(new THREE.TorusGeometry(r, 0.003, 6, 48), m.bronze, [-3.38, y, -3.2], horizontal)
  }
  s.ellipse(m.bronze, [-3.38, 1.255, -3.2], [0.016, 0.012, 0.016])
  // 香薰蜡烛的黄铜托碟和烛芯
  s.cylinder(m.bronze, [-3.02, 0.764, -3.3], 0.049, 0.008, 0.055)
  s.cylinder(f.espresso, [-3.02, 0.842, -3.3], 0.0018, 0.02)
  s.add(new THREE.TorusGeometry(0.035, 0.002, 6, 32), m.bronze, [-3.02, 0.833, -3.3], horizontal)
  // 瓷盆多肉叶片沿黄金角螺旋展开
  s.cylinder(m.ceramic, [-2.28, 0.8, -3.28], 0.039, 0.08, 0.057)
  s.cylinder(f.espresso, [-2.28, 0.84, -3.28], 0.052, 0.003)
  for (let i = 0; i < 21; i++) {
    const a = 2.4 * i
    const rise = 0.035 + i * 0.004
    s.add(new ParametricGeometry((u, v, p) => {
      const w = 2 * u - 1
      p.set(w * 0.02 * Math.sin(Math.PI * v), rise * v + 0.011 * (w*w + Math.sin(3*v)), v * (0.097 - i * 0.004))
    }, 4, 7), f.leaf, [-2.28, 0.839, -3.28], [0, a, 0])
  }
  return s.merge()
}

export function lampShade() {
  return new ParametricGeometry((u, v, p) => {
    const a = 2 * Math.PI * u
    const r = 0.14 - 0.063 * v + 0.0031 * Math.cos(48 * a)
    p.set(r * Math.sin(a), (v - 0.5) * 0.17, r * Math.cos(a))
  }, 192, 2)
}

export function foldedLetter() {
  const { canvas, ctx } = makeCanvas(768, 512)
  ctx.fillStyle = '#e5c9a4'
  ctx.fillRect(0, 0, 768, 512)
  for (const [x0, x1, y, color] of [[0, 768, 512, '#f5dec3'], [0, 768, 0, '#fff0d9']] as const) {
    ctx.shadowColor = '#7d3d1b77'
    ctx.shadowOffsetY = 7
    ctx.shadowBlur = 18
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.lineTo(384, y === 0 ? 293 : 211)
    ctx.lineTo(x1, y)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#b68d58'
    ctx.stroke()
  }
  ctx.fillStyle = '#916042'
  ctx.textAlign = 'center'
  ctx.font = 'italic 38px Georgia, serif'
  ctx.fillText('25 December', 384, 446)
  return toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
}

export function baySeat() {
  const s = new Joinery()
  const { m, f } = s
  s.shadow(2,-3.05,3.86,1.24)
  s.box(f.espresso, [2,0.085,-3.16], [2.65,0.17,0.42],0.012)
  s.box(m.led,[2,0.111,-2.945],[2.6,0.013,0.018],0.004)
  s.box(f.walnut,[2,0.258,-3.113],[2.8,0.274,0.535],0.025)
  for (const x of [1.08,2,2.92]) {
    s.box(f.walnut,[x,0.257,-2.839],[0.906,0.239,0.024],0.009)
    s.box(m.bronze,[x,0.333,-2.821],[0.155,0.006,0.012],0.003)
  }
  s.box(f.bouclé,[2,0.471,-3.08],[2.76,0.157,0.548],0.072)
  s.seam(m.piping,0.004,[[0.65,0.48,-2.888],[0.73,0.48,-2.812],[2,0.48,-2.806],[3.27,0.48,-2.812],[3.35,0.48,-2.888]])
  pillow(s,1.05,-3.18,0.43,0.42,f.moss,-0.22,-0.15)
  pillow(s,1.39,-3.08,0.37,0.32,f.biscuit,-0.22,0.2)
  pillow(s,2.94,-3.18,0.52,0.43,f.garnet,-0.24,0.18)
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,0.557,-3.276), new THREE.Vector3(0,0.56,-3.037),
    new THREE.Vector3(0,0.552,-2.864), new THREE.Vector3(0,0.511,-2.797),
    new THREE.Vector3(0,0.279,-2.775), new THREE.Vector3(0,0.136,-2.743),
  ])
  const drape = (u: number,v: number,p: THREE.Vector3) => {
    path.getPoint(v,p)
    const fold = 0.017*Math.sin(27*u+v*2)+0.004*Math.sin(55*u-v*9)
    const fall = THREE.MathUtils.smoothstep(v,0.38,0.7)
    p.x = 2.26 + (u-0.5)*0.585 + 0.16*v
    p.y += (1-fall)*(0.025+fold) + Math.sin(u*6.3)*fall*0.04
    p.z += fall*(0.025+fold) + Math.sin(u*2.7)*0.005
  }
  s.add(new ParametricGeometry(drape,52,31),f.linen,origin)
  for (const u of [0.028,0.052,0.948,0.972]) {
    const edge = Array.from({length:35},(_,i): XYZ => {
      const pt = new THREE.Vector3()
      drape(u,i/34,pt)
      return pt.toArray()
    })
    s.seam(f.biscuit,0.003,edge)
  }
  return s.merge()
}
