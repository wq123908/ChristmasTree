import { BufferGeometry, Float32BufferAttribute } from 'three'
import { createRng, fbm } from '../../textures/canvasKit'

type Ink = [number, number, number]
const { sin, cos, PI } = Math
const TAU = PI * 2
const peat: Ink = [0.009, 0.018, 0.026]
const granite: Ink = [0.037, 0.068, 0.085]
const moss: Ink = [0.029, 0.072, 0.056]
const rush: Ink = [0.047, 0.134, 0.106]
const straw: Ink = [0.195, 0.129, 0.067]
const frost: Ink = [0.54, 0.66, 0.65]
const fir: Ink = [0.009, 0.034, 0.042]

/** 所有岛岸共用一批顶点，草叶、远松也各自合并。颜色为线性空间。 */
class Batch {
  private positions: number[] = []
  private ink: number[] = []
  private uv: number[] = []
  private indices: number[] = []

  get count() {
    return this.positions.length / 3
  }

  vertex(x: number, y: number, z: number, color: Ink, gain: number, a = 0, b = 0) {
    this.positions.push(x, Math.max(0, y), z)
    this.ink.push(color[0] * gain, color[1] * gain, color[2] * gain)
    this.uv.push(a, b)
  }

  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, b, d, c)
  }

  // 逐行连接规则的条带，n 为一整行的顶点数。
  stitch(n: number) {
    const i = this.count - 1
    this.quad(i - n - 1, i - n, i - 1, i)
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    g.setAttribute('aInk', new Float32BufferAttribute(this.ink, 3))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
}

export const FIR_VARIANTS = 6

function forest(bed: Batch, pines: Batch) {
  const rand = createRng(20191225)

  // 视野正中留出山口，近岸、对岸、最远的山脊彼此遮挡，沿岸留出宽窄不同的水道。
  function cape(start: number, end: number, radius: number, width: number, height: number, treeSize: number) {
    const arc = (end - start) * PI / 180
    const steps = Math.ceil(arc * radius * 1.35)
    const rows = 8
    function sample(u: number, v: number) {
      const angle = start * PI / 180 + u * arc
      const edge = Math.min(1, Math.min(u, 1 - u) * 6.2)
      const d = radius + width * v + 1.65 * sin(angle * 5 + radius) + 1.13 * sin(angle * 9)
        + 0.91 * cos(angle * 13 + radius) + 0.4 * sin(angle * 20)
      const x = sin(angle) * d
      const z = 1 - cos(angle) * d
      const crest = fbm(x * 0.095, z * 0.095, 4, 66)
      const y = Math.pow(Math.max(0, sin(PI * v)), 0.66) * height * edge * (0.12 + 1.25 * crest)
      return { x, y, z, angle, edge, crest }
    }

    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= rows; j++) {
        const { x, y, z } = sample(i / steps, j / rows)
        bed.vertex(x, y, z, j < 2 ? granite : peat, 0.2 + 0.36 * rand())
        if (i && j) bed.stitch(rows + 1)
      }
    }

    const count = Math.ceil(radius * arc * 3.1)
    for (let i = 0; i < count; i++) {
      const { x, y, z, angle, edge, crest } = sample((i + rand()) / count, 0.09 + rand() * 0.63)
      const h = treeSize * (0.35 + 0.8 * rand()) * (0.43 + crest) * (0.22 + edge * 0.78)
      if (h < 0.45) continue
      const w = h * (0.18 + 0.15 * rand())
      const dx = cos(angle) * w, dz = sin(angle) * w
      const col = Math.floor(rand() * FIR_VARIANTS)
      const reverse = rand() > 0.5
      const gain = 0.48 + rand() * 0.6
      const lean = (rand() - 0.5) * h * 0.105
      for (let row = 0; row < 2; row++) {
        for (let side = 0; side < 2; side++) {
          const sign = side * 2 - 1
          const u = (col + (reverse ? 1 - side : side)) / FIR_VARIANTS
          pines.vertex(x + sign * dx + row * lean, y + row * h - 0.21, z + sign * dz,
            fir, gain * (0.31 + 0.69 * row), u, row)
        }
      }
      pines.stitch(2)
    }
  }

  cape(-140, -29, 23, 9, 1.7, 4.2)
  cape(38, 112, 21, 11, 2.1, 4.4)
  cape(135, 210, 25, 8, 1.6, 4.7)
  cape(-192, -21, 41, 10, 2.4, 4.6)
  cape(32, 184, 38, 10, 2.1, 4.4)
}

export function habitatGeometry() {
  const rand = createRng(122506)
  const bed = new Batch()
  const leaves = new Batch()
  const pines = new Batch()
  forest(bed, pines)

  // 冰川磨圆的石块和泥炭丘共用一套沿水线起伏的非对称截面。
  function shoal(x: number, z: number, rx: number, rz: number, h: number, grass: boolean) {
    const segments = grass ? 24 : 10
    const seed = TAU * rand()
    const skew = 0.34 * (rand() - 0.5)
    const ink = grass ? moss : granite
    const light = 0.63 + rand() * 0.45
    const rings = [1, 0.93, 0.66, 0.32, 0]
    for (let j = 0; j < rings.length; j++) {
      for (let i = 0; i <= segments; i++) {
        const a = i * TAU / segments
        const r = rings[j] * (1 + 0.11 * sin(a * 3 + seed) + 0.06 * cos(a * 5 + seed))
        const p = cos(a) * r
        const q = sin(a) * r
        const px = x + (p + skew * (1 - r)) * rx, pz = z + q * rz
        const y = h * Math.sqrt(1 - rings[j] ** 2) * (1 + q * 0.14 + p * skew + 0.05 * sin(a * 5) * r)
        bed.vertex(px, y, pz, ink, light * (0.13 + 0.21 * j - 0.09 * q + 0.14 * p))
        if (i && j) bed.stitch(segments + 1)
      }
    }
  }

  // uv.x 储存弯曲量，uv.y 是茎所在小片水域的风相位，茎叶和穗尖同向摆动。
  function blade(x: number, y: number, z: number, h: number, a: number, phase: number) {
    const reach = h * (0.24 + 0.73 * rand())
    const width = 0.005 + h * (0.008 + 0.018 * rand())
    const twist = rand() * 2 - 1
    const gain = 0.43 + 0.89 * rand()
    const color = rand() > 0.84 ? straw : rush
    for (let j = 0; j <= 4; j++) {
      const t = j / 4
      const p = x + cos(a) * t * t * reach, q = z + sin(a) * t * t * reach
      const top = y + h * t - 0.51 * reach * t * t * t
      const w = width * (1 - 0.995 * t * t)
      const dx = -sin(a + twist * t) * w, dz = cos(a + twist * t) * w
      const shade = gain * (0.06 + 0.94 * t)
      leaves.vertex(p - dx, top, q - dz, color, shade * 0.37, h * t * t, phase)
      leaves.vertex(p + dx, top, q + dz, color, shade, h * t * t, phase)
      if (j) leaves.stitch(2)
    }
  }

  // 水烛的棕穗和白色羊胡子草，茎弯曲，穗顺着梢端的切线生长。
  function stalk(x: number, y: number, z: number, h: number, cotton: boolean) {
    const phase = x * 0.75 + z * 0.4
    const dx = h * (rand() - 0.46) * 0.42, dz = h * (rand() - 0.5) * 0.45
    const segments = 6
    const head: Ink = cotton ? frost : [0.182, 0.080, 0.048]
    const profile = cotton ? [[0, 0.004], [0.022, 0.022], [0.049, 0.028], [0.065, 0.003]]
      : [[0, 0.006], [0.012, 0.018], [0.155, 0.016], [0.17, 0.003], [0.229, 0.001]]
    for (let j = -3; j < profile.length; j++) {
      const t = j < 0 ? 1 + j / 3 : 1 + profile[j][0] / h
      const radius = j < 0 ? (cotton ? 0.002 : 0.005) : profile[j][1]
      const ink = j < 0 ? straw : head
      for (let k = 0; k <= segments; k++) {
        const a = TAU * k / segments
        const gain = (0.68 - 0.32 * sin(a) + 0.17 * cos(a)) * (j === 0 ? 0.37 : 0.47 + 0.5 * t)
        leaves.vertex(x + dx * t * t + cos(a) * radius, y + h * t, z + dz * t * t + sin(a) * radius,
          ink, gain, h * t * t, phase)
        if (k && j > -3) leaves.stitch(segments + 1)
      }
    }
  }

  function islet(x: number, z: number, rx: number, rz: number, height: number, n: number) {
    const mound = 0.15 * height
    shoal(x, z, rx * 0.75, rz * 0.75, mound, true)
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU, r = Math.sqrt(rand())
      const px = x + cos(a) * rx * r, pz = z + sin(a) * rz * r
      const base = mound * Math.sqrt(Math.max(0, 1 - 2.4 * r * r)) * 0.7
      const phase = px * 0.75 + pz * 0.4
      const h = height * (0.29 + 0.56 * rand()) * (1 - 0.42 * r)
      for (let b = 0; b < 10; b++) {
        blade(px + (rand() - 0.5) * 0.08, base, pz + (rand() - 0.5) * 0.08,
          h * (0.54 + 0.68 * rand()), b * 2.4 + a, phase)
      }
      if (i % 4 === 0) {
        const pale = rand() > 0.48
        stalk(px, base, pz, height * (0.64 + 0.34 * rand()) * (pale ? 0.72 : 1), pale)
      }
      if (i % 3 === 0) {
        const s = (0.041 + rand() ** 2 * 0.31) * height
        shoal(x + cos(a) * rx * 0.81, z + sin(a) * rz * 0.81, s * 1.28, s, s * (0.36 + 0.5 * rand()), false)
      }
    }
  }

  // 起点前方由两处莎草丛夹出水路。沿途其余小丘控制在眼高以下。
  islet(-3.46, -0.52, 1.32, 0.82, 1.07, 40)
  islet(3.64, 0.27, 1.21, 0.94, 1.02, 36)
  islet(4.84, -1.15, 1.32, 0.69, 0.86, 26)
  islet(-5.9, 2.92, 0.93, 1.74, 1.27, 29)
  islet(6.68, 4.34, 1.25, 1.36, 1.12, 29)
  islet(-2.65, 7.76, 1.92, 0.65, 1.14, 28)
  islet(1.24, 9.45, 2.2, 1.23, 1.32, 37)
  islet(-6.48, -7.85, 1.86, 1.03, 0.91, 32)
  islet(4.96, -8.54, 1.41, 0.74, 0.76, 22)
  islet(8.22, -8.04, 2.25, 1.7, 1.3, 40)
  islet(-11.22, -8.61, 2.78, 1.58, 1.4, 32)
  islet(-13.18, 0.68, 1.6, 2.86, 1.52, 29)
  islet(12.34, -0.72, 1.98, 3.33, 1.44, 31)

  lilies(bed, leaves, rand, -2.02, 0.06)
  lilies(bed, leaves, rand, 2.33, -0.64)

  return { bed: bed.build(), leaves: leaves.build(), pines: pines.build() }
}

/** 浮叶的心形缺口、略卷的叶缘与半开的三轮花瓣。 */
function lilies(bed: Batch, leaves: Batch, rand: () => number, x: number, z: number) {
  const leaf: Ink = [0.042, 0.117, 0.089]
  const blush: Ink = [0.98, 0.51, 0.53]
  const ivory: Ink = [1.04, 0.88, 0.81]
  for (let i = 0; i < 9; i++) {
    const theta = i * 2.4, dist = 0.14 + 0.062 * i
    const px = x + cos(theta) * dist, pz = z + sin(theta) * dist
    const r = 0.068 + rand() * 0.092, notch = TAU * rand()
    for (let j = 0; j <= 20; j++) {
      const a = notch + 5.82 * j / 20
      const edge = r * (1 + 0.056 * sin(a * 8))
      bed.vertex(px, 0.006, pz, leaf, 0.22)
      bed.vertex(px + cos(a) * edge, 0.018 + 0.008 * sin(a * 3), pz + sin(a) * edge, leaf, 0.44 + 0.2 * rand())
      if (j) bed.stitch(2)
    }
  }
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4
    const k = i / 21
    for (let j = 0; j <= 4; j++) {
      const t = j / 4
      const r = (0.125 - 0.097 * k) * t
      const y = 0.016 + t * (0.038 + 0.072 * k) + 0.027 * t * t
      const w = 0.026 * sin(PI * t) * (1 - 0.48 * k)
      const color = i < 10 ? blush : ivory
      leaves.vertex(x + cos(a) * r - sin(a) * w, y, z + sin(a) * r + cos(a) * w, color, 0.21 + t * 0.33)
      leaves.vertex(x + cos(a) * r + sin(a) * w, y, z + sin(a) * r - cos(a) * w, color, 0.18 + t * 0.83)
      if (j) leaves.stitch(2)
    }
  }
}
