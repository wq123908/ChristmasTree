import { useMemo } from 'react'
import * as THREE from 'three'
import { addGrain, createRng, makeCanvas, toTexture } from '../../textures/canvasKit'
import { getTextures } from '../assets'
import { Furniture, type Position } from './dayFurniture'

const TAU = Math.PI * 2
const zero: Position = [0, 0, 0]
const signedPower = (x: number, power: number) => Math.sign(x) * Math.abs(x) ** power
const smooth = THREE.MathUtils.smoothstep
type Surface = (u: number, v: number, p: THREE.Vector3) => void

/** 直接在有索引的网格上裁出布面，软包、压褶和滚边使用相同的采样函数。 */
function fabric(width: number, height: number, sample: Surface, sx = 1, sy = 1) {
  const geo = new THREE.PlaneGeometry(1, 1, width, height)
  const { position, uv } = geo.attributes
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    sample(u, v, p)
    position.setXYZ(i, p.x, p.y, p.z)
    uv.setXY(i, u * sx, v * sy)
  }
  geo.computeVertexNormals()
  return geo
}

function welt(at: (t: number, p: THREE.Vector3) => void, segments: number, closed = true, radius = 0.0038) {
  const count = closed ? segments : segments + 1
  const points = Array.from({ length: count }, (_, i) => {
    const p = new THREE.Vector3()
    at(i / segments, p)
    return p
  })
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), segments, radius, 4, closed)
}

// 沙发的细圈绒用同一组纤维高度控制染色和凹凸，编织毯则保留较粗的针脚。
let boucle: THREE.CanvasTexture | undefined
function upholstery() {
  if (boucle) return boucle
  const n = 384
  const { canvas, ctx } = makeCanvas(n,n)
  const rng = createRng(2019)
  const image = ctx.createImageData(n,n)
  const yarn = Float32Array.from({length: n*n}, () => rng())
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y*n + x
    const course = Math.sin((y + 0.6*Math.sin(x * TAU / 8)) * TAU / 4)
    const knot = yarn[i] + yarn[y*n + (x+1)%n] + yarn[(i+n)%yarn.length]
    const v = 228 + (knot - 1.5) * 32 + course * 7 - (yarn[i] > 0.98 ? 26 : 0)
    image.data.set([v, v-2, v-6, 255], i*4)
  }
  ctx.putImageData(image,0,0)
  return boucle = toTexture(canvas, { colorSpace: THREE.SRGBColorSpace, repeat: [3.5,3.5] })
}

function textiles() {
  const t = getTextures()
  function woven(color: string, chunky = false) {
    const map = chunky ? t.knit.map : upholstery()
    return new THREE.MeshPhysicalMaterial({
      color, map, bumpMap: chunky ? t.knit.bumpMap : map, bumpScale: chunky ? 0.003 : 0.00075,
      roughness: 0.91, side: THREE.DoubleSide,
      sheen: chunky ? 0.36 : 0.25, sheenRoughness: 0.8, sheenColor: color,
    })
  }
  return {
    wool: woven('#ffefdb'),
    trim: new THREE.MeshStandardMaterial({ color: '#d4bfa2', roughness: 0.86 }),
    juniper: woven('#435e50', true),
    merlot: woven('#9e3b35', true),
    throw: woven('#ab7651', true),
  }
}

type Textiles = ReturnType<typeof textiles>

/** 围合式沙发。扶手与靠背连续弯成马蹄形，扶手末端沿纵轴渐次收圆。 */
function sofa(f: Furniture, cloth: Textiles) {
  const path = new THREE.CatmullRomCurve3([
    [2.182, 0, -1.122], [1.836, 0, -1.127], [1.55, 0, -1.067],
    [1.399, 0, -0.872], [1.391, 0, -0.19], [1.399, 0, 0.492],
    [1.55, 0, 0.687], [1.836, 0, 0.747], [2.182, 0, 0.742],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const tangent = new THREE.Vector3()
  const surround: Surface = (u, v, p) => {
    const along = THREE.MathUtils.clamp((u - 0.052) / 0.896, 0, 1)
    const end = (u - 0.052 - along * 0.896) / 0.052 * Math.PI / 2
    path.getPointAt(along, p)
    path.getTangentAt(along, tangent)
    const back = 1 - smooth(p.x, 1.46, 2.08)
    const width = 0.106 + 0.008 * back
    const top = 0.607 + 0.209 * back
    const round = signedPower(Math.cos(end), 0.72)
    const fold = Math.sin(149 * u + Math.sin(21 * v)) * 0.0018 + Math.cos(94 * u - 7 * v) * 0.002
    const seam = Math.exp(-(((u - 0.5) * 108) ** 2)) + Math.exp(-(((Math.abs(u - 0.5) - 0.258) * 108) ** 2))
    const across = signedPower(Math.cos(v * TAU), 0.74) * round * (width + fold - seam * 0.009)
    const rise = signedPower(Math.sin(v * TAU), 0.60) * round
    p.y = 0.16 + (top - 0.16) * (0.5 + 0.5 * rise)
    p.x += tangent.z * across + 0.111 * Math.abs(Math.sin(end)) - 0.004 * rise * back
    p.z -= tangent.x * across
  }
  f.put(cloth.wool, fabric(156, 30, surround, 3.5, 1.36), zero)
  f.put(cloth.trim, welt((u, p) => surround(u, 0.355, p), 76, false), zero)
  for (const u of [0.242,0.5,0.758]) {
    f.put(cloth.trim, welt((v, p) => surround(u, 0.365 + 0.33*v, p), 18, false, 0.002), zero)
  }

  // 椭圆截面的坐垫，中间略微下沉，两边的面料逐渐向内收拢。
  const pad = (rx: number, ry: number, rz: number, seat: boolean): Surface => (u, v, p) => {
    const angle = -TAU * u
    const slope = (v - 0.5) * Math.PI
    const c = Math.cos(angle), s = Math.sin(angle)
    const radial = signedPower(Math.cos(slope), 0.61) / (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** 0.2
    const a = c * radial, b = s * radial
    const dent = seat ? 0.021 * Math.exp(-5 * a * a - 14 * (Math.abs(b) - 0.46) ** 2) : 0
    const gather = 0.002 * Math.cos(38 * angle + 6 * v) * radial ** 6
    p.set(rx * a, ry * signedPower(Math.sin(slope), 0.55) - v * dent + gather, b * (rz + 0.016 * a))
  }
  const seat = pad(0.412, 0.109, 0.836, true)
  const center: Position = [1.877, 0.375, -0.19]
  f.put(cloth.wool, fabric(88, 18, seat, 4, 1.2), center)
  f.put(cloth.trim, welt((u, p) => seat(u, 0.612, p), 100), center)
  f.put(cloth.wool, fabric(64, 12, pad(0.509, 0.106, 1.029, false), 4, 1), [1.774, 0.198, -0.19])
  f.put(f.m.woodDark, fabric(48, 8, pad(0.447, 0.072, 0.929, false)), [1.775, 0.085, -0.19])

  function cushion(pos: Position, angles: Position, w: number, h: number, loft: number, material: THREE.Material) {
    const profile: Surface = (u, v, p) => {
      const a = u * 2 - 1, b = v * 2 - 1
      const stuffing = Math.max(0, (1 - a * a) * (1 - b * b)) ** 0.44
      const pinches = Math.sin(24 * a + 5 * b) * Math.cos(14 * b - a) + 0.57 * Math.sin(29 * b + 5 * a)
      const seam = 0.006 * Math.sin(7 * b + 2 * a) + 0.004 * Math.sin(8 * a)
      const thickness = loft * stuffing * (1 + 0.15 * pinches * (1 - stuffing) ** 2)
      p.set(seam + thickness, b * h * (0.46 + 0.04 * a * a), -a * w * (0.482 + 0.018 * b * b))
    }
    for (const face of [1, -1]) {
      f.put(material, fabric(w > 0.48 ? 28 : 20, 16, (u, v, p) => {
        profile(u, v, p)
        if (face < 0) {
          const a = u * 2 - 1, b = v * 2 - 1
          p.x = 0.012 * Math.sin(7 * b + 2 * a) + 0.008 * Math.sin(8 * a) - p.x
        }
      }, w * 1.2, h * 1.2), pos, angles)
    }
    const edge = welt((t, p) => {
      const i = Math.floor(4 * t), f = 4 * t - i
      profile([f, 1, 1-f, 0][i], [0, f, 1, 1-f][i], p)
    }, 48, true, 0.0034)
    f.put(cloth.trim, edge, pos, angles)
  }
  cushion([1.592, 0.683, -0.581], [-0.02, -0.06, 0.22], 0.805, 0.494, 0.145, cloth.wool)
  cushion([1.604, 0.676, 0.205], [0.02, 0.06, 0.255], 0.796, 0.489, 0.147, cloth.wool)
  cushion([1.777, 0.651, -0.764], [-0.13, -0.42, 0.27], 0.406, 0.406, 0.115, cloth.juniper)
  cushion([1.775, 0.643, 0.402], [0.25, 0.29, 0.33], 0.405, 0.408, 0.128, cloth.merlot)
}

/** 顺着扶手的起伏铺开针织毯，再沿重力方向垂下。纬向滚边与流苏共享同一个下摆。 */
function blanket(f: Furniture, cloth: Textiles) {
  const fall = new THREE.CatmullRomCurve3([
    [-0.679, 0.492], [-0.82, 0.502], [-0.969, 0.517], [-1.042, 0.61],
    [-1.135, 0.638], [-1.23, 0.599], [-1.268, 0.472], [-1.282, 0.345], [-1.286, 0.221],
  ].map(([z, y]) => new THREE.Vector3(0, y, z)))
  const drape: Surface = (u, v, p) => {
    const folds = Math.sin(20*u + 2*v) + 0.53*Math.cos(34*u - 5*v) + 0.22*Math.cos(51*u + 5*v)
    const drop = smooth(v, 0.38, 0.69)
    fall.getPointAt(v, p)
    p.x = 1.854 + (0.365 + 0.038 * drop) * u + 0.012 * Math.sin(7 * v + u * 3)
    p.y += (1 - drop) * (0.012 * folds + 0.012) + drop * (0.052 * u + 0.017 * Math.sin(8 * u + 3*v))
    p.z += (1 - v) * (0.053 * u + 0.014 * Math.cos(9 * u)) + 0.016 * (drop + 0.25) * folds
  }
  f.put(cloth.throw, fabric(40, 36, drape, 0.84, 1.66), zero)
  for (const v of [0.054, 0.074, 0.905, 0.932, 0.962]) {
    const line = welt((u, p) => {
      drape(u, v, p)
      if (v < 0.5) p.y += 0.001
      else p.z -= 0.001
    }, 39, false, v === 0.932 ? 0.006 : 0.002)
    f.put(cloth.trim, line, zero)
  }
  for (let i = 0; i <= 24; i++) {
    const p = new THREE.Vector3()
    drape(i/24, 1, p)
    const length = 0.054 + 0.016 * Math.sin(i * 13.6)
    f.rod(cloth.trim, p.toArray(), [p.x+Math.sin(i)*0.008, p.y-length, p.z-0.01], 0.002, 0.004)
  }
}

/** 羊毛毯的抽象拱形纹样。地面接触阴影直接织入纹理，不增加透明叠层。 */
function rug(f: Furniture) {
  const width = 2.44, depth = 3.04
  const { canvas, ctx } = makeCanvas(560, 704)
  const random = createRng(1225)
  ctx.fillStyle = '#c9b8a6'
  ctx.fillRect(0, 0, 560, 704)
  ctx.fillStyle = '#ad9988'
  ctx.beginPath()
  ctx.arc(562, 583, 204, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#b8ac99'
  ctx.fillRect(92, 0, 390, 206)
  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = i % 5 === 0 ? '#e4d7c4' : '#e0d2bf'
    ctx.lineWidth = i % 5 === 0 ? 5 : 2
    ctx.beginPath()
    ctx.arc(214, 247, 158 + i * 8, 0, Math.PI, true)
    ctx.lineTo(56-i*8, 704)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(571, 558, 199-i*8, Math.PI, Math.PI/2, true)
    ctx.stroke()
    ctx.fillStyle = '#e0d2bf'
    ctx.fillRect(371+i*8, 247, 2, 311)
  }
  for (let y = 0; y < 704; y += 2) {
    ctx.fillStyle = 'rgba(84,56,36,' + (random() * 0.075 + 0.03) + ')'
    ctx.fillRect(0, y, 560, 0.9)
  }
  ctx.lineWidth = 2
  ctx.strokeStyle = '#867362'
  for (const k of [7, 14]) {
    ctx.beginPath()
    ctx.roundRect(k, k, 560 - 2*k, 704 - 2*k, 34-k)
    ctx.stroke()
  }
  function shadow(x: number, z: number, a: number, b: number, alpha: number) {
    ctx.save()
    ctx.translate(560*(x-1.14)/width, 704*(z+1.63)/depth)
    ctx.scale(560*a/width, 704*b/depth)
    const gradient = ctx.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0, '#271b16')
    gradient.addColorStop(0.56, '#38281eda')
    gradient.addColorStop(1, '#48302300')
    ctx.globalAlpha = alpha
    ctx.fillStyle = gradient
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  shadow(1.78, -0.19, 0.77, 1.39, 0.67)
  shadow(2.9, -0.2, 0.51, 0.49, 0.35)
  shadow(2.9, -0.2, 0.315, 0.315, 0.72)
  shadow(1.9, 1.15, 0.34, 0.34, 0.65)
  addGrain(ctx, 560, 704, 24, 44)
  const surface = new THREE.MeshStandardMaterial({
    map: toTexture(canvas, { colorSpace: THREE.SRGBColorSpace }),
    bumpMap: getTextures().knitFine.bumpMap, bumpScale: 0.002, roughness: 0.97,
  })
  const outline = new THREE.Shape()
  const a = width / 2, b = depth / 2, r = 0.15
  outline.moveTo(-a + r, -b)
  outline.lineTo(a - r, -b)
  outline.quadraticCurveTo(a, -b, a, -b + r)
  outline.lineTo(a, b-r)
  outline.quadraticCurveTo(a, b, a-r, b)
  outline.lineTo(-a+r, b)
  outline.quadraticCurveTo(-a, b, -a, b-r)
  outline.lineTo(-a, -b+r)
  outline.quadraticCurveTo(-a, -b, -a+r, -b)
  const body = new THREE.ExtrudeGeometry(outline, { depth: 0.011, bevelSegments: 2, bevelSize: 0.003, bevelThickness: 0.003 })
  const { uv, position } = body.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i)/width, 0.5 + position.getY(i)/depth)
  }
  f.put(surface, body.rotateX(-Math.PI/2), [2.36, 0.004, -0.11])
}

function table(f: Furniture) {
  const { m } = f
  const center: Position = [2.9, 0, -0.2]
  // 烟熏胡桃木半圆槽鼓座，收腰藏在桌面下。浅洞石台面做反斜倒角。
  f.lathe(m.walnut, center, [[0.20,0.018], [0.208,0.037], [0.20,0.32], [0.17,0.351], [0.17,0.427]])
  for (let i=0; i<56; i++) {
    const a = i * TAU/56
    f.drum(m.walnut, [2.9+0.202*Math.cos(a), 0.191, -0.2+0.202*Math.sin(a)], 0.011, 0.297)
  }
  f.rim(m.bronze, [2.9,0.043,-0.2], 0.208, 0.006)
  f.drum(m.walnut, [2.9,0.403,-0.2], 0.34, 0.032, 0.26)
  f.rim(m.bronze, [2.9,0.418,-0.2], 0.345, 0.003)
  f.lathe(m.limestone, center, [[0,0.418], [0.351,0.418], [0.397,0.441], [0.4,0.446], [0.4,0.456], [0.396,0.46]])
  f.put(m.limestone, new THREE.CircleGeometry(0.396, 48).rotateX(-Math.PI/2), [2.9, 0.46, -0.2])
  for (const [x,z] of [[2.78,-0.33],[3.03,-0.07]]) {
    f.rim(m.bronze, [x,0.4605,z], 0.059, 0.0016)
    f.wash(m.shade, [x,0.461,z], 0.164, 0.164)
  }
  // 一册棕色小书，封面烫金的两枚星与七个星点。
  const cover: Position = [0,-0.137,0]
  const book = (x: number, y: number, z: number): Position =>
    new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0), cover[1]).add(new THREE.Vector3(2.759,0.46,-0.058)).toArray()
  f.block(m.enamel, book(0,0.011,0), [0.135,0.016,0.187], 0.002, cover)
  for (const h of [0.002,0.021]) f.block(m.woodDark, book(0,h,0), [0.142,0.004,0.194], 0.002, cover)
  f.block(m.woodDark, book(-0.069,0.012,0), [0.006,0.021,0.194], 0.002, cover)
  for (const [x,z,size] of [[0.014,-0.03,0.046],[-0.015,0.008,0.024]]) {
    for (const angle of [0, Math.PI/2]) {
      f.oval(m.bronze, book(x,0.023,z), [size*0.5,0.0009,0.0022], [0,cover[1]+angle,0])
    }
  }
  for (let i=-3;i<=3;i++) f.drum(m.bronze, book(i*0.009,0.0236,0.061),0.0015,0.001)
}

function furnish() {
  const f = new Furniture()
  const cloth = textiles()
  sofa(f, cloth)
  blanket(f, cloth)
  rug(f)
  table(f)
  return f.bake()
}

export function Lounge() {
  const pieces = useMemo(furnish, [])
  return (
    <group>
      {pieces.map(({ material, geometry }) => (
        <mesh key={material.uuid} material={material} geometry={geometry}
          castShadow={!material.transparent} receiveShadow={!material.transparent} />
      ))}
    </group>
  )
}
