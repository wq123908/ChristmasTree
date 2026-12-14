import * as THREE from 'three'
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import { createRng, makeCanvas, toTexture } from '../../textures/canvasKit'
import { getTextures } from '../assets'
import { BedroomSet, pillow } from './bedroomSet'

type Point = [number, number, number]
type Sample = (u: number, v: number, p: THREE.Vector3) => number
const tau = Math.PI * 2
const smooth = THREE.MathUtils.smoothstep
const length = 2.46
const reach = 1.362
const rugTop = 0.028

// 颜色描述面料内部的遮蔽，缝线和包边共用布面坐标。
function cloth(m: number, n: number, sample: Sample, width: number, depth: number) {
  const geometry = new THREE.PlaneGeometry(1, 1, m, n)
  const { position, uv } = geometry.attributes
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i)
    const shade = sample(u, v, p)
    position.setXYZ(i, p.x, p.y, p.z)
    uv.setXY(i, width * u, depth * v)
    colors.setXYZ(i, shade, shade, shade)
  }
  geometry.setAttribute('color', colors)
  geometry.computeVertexNormals()
  return geometry
}

function cord(at: (t: number, p: THREE.Vector3) => void, count: number, radius: number, loop = false) {
  const pts = Array.from({ length: count + (loop ? 0 : 1) }, (_, i) => {
    const p = new THREE.Vector3()
    at(i / count, p)
    return p
  })
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, loop), count, radius, 4, loop)
}

// 从床面向下卷，床角处斜着自然垂得更长。loft 沿法线偏移，避免毯子在侧面陷进被子。
function drape(x: number, z: number, loft: number, p: THREE.Vector3) {
  const side = Math.max(0, Math.abs(x) - 0.924)
  const tail = Math.max(0, z - 1.97)
  const d = Math.hypot(side, tail)
  const drop = 1 - Math.exp(-d / 0.135)
  const fold = 0.012 * Math.sin(17*x + 3*z) + 0.009 * Math.cos(12*z - 5*x)
    + 0.004 * Math.sin(32*x + 17*z + Math.cos(18*z))
  const crease = 0.017 * Math.exp(-(((z + 0.13 * x - 1.05) * 18) ** 2)) * smooth(x, -0.61, 0.92)
  const gather = 0.018 * Math.sin(23*x + 2*z) + 0.012 * Math.cos(19*z - x*5) + 0.007 * Math.sin(37*z - 3*x)
  const lift = (loft + gather) * drop
  p.set(
    x + Math.sign(x) * (0.16 * (1 - Math.exp(-side / 0.14)) - side + lift * smooth(side, 0, 0.13)),
    0.651 + fold - crease - d + 0.139 * drop + loft * (1 - drop),
    z + 0.174 * (1 - Math.exp(-tail / 0.147)) - tail + lift * smooth(tail, 0, 0.13),
  )
}

// 将被首和被尾折回到内衬，包边在转弯的侧面也有真实厚度。
function bedding(s: BedroomSet, pos: Point) {
  const { m } = s
  const sateen = m.linen.clone()
  sateen.vertexColors = true
  sateen.roughness = 0.77
  const wool = m.ink.clone()
  wool.vertexColors = true
  const cuffEnd = (x: number) => 0.913 + 0.019 * Math.sin(4*x) + 0.015 * Math.cos(9*x)
  const blanket = (x: number) => 1.44 + 0.066*x + 0.012 * Math.sin(6*x)
  for (const layer of ['quilt','cuff','runner'] as const) {
    const runner = layer === 'runner'
    const cuff = layer === 'cuff'
    const mat = runner ? wool : sateen
    const wide = reach + (runner ? 0.087 : cuff ? -0.01 : 0)
    const radius = runner ? 0.008 : cuff ? 0.028 : 0.039
    const surface = (u: number, v: number, angle: number, p: THREE.Vector3) => {
      const x = wide * (2 * u - 1)
      const start = runner ? blanket(x) : 0.532 + 0.012 * Math.sin(x*5)
      const end = runner ? start + 0.439 : cuff ? cuffEnd(x) : length
      const z = start + (end - start) * v + (2*v - 1) * radius * Math.sin(angle)
      const lift = runner ? 0.024 + 0.004 * Math.sin(9*x + 21*z) : cuff ? 0.064 + 0.007 * Math.cos(10*x - 8*z) : 0
      drape(x, z, lift - radius * (1 - Math.cos(angle)), p)
      const occlusion = runner || cuff ? 1 : (0.71 + 0.29 * smooth(z - cuffEnd(x), 0, 0.092))
        * (0.74 + 0.26 * smooth(Math.abs(z - blanket(x) - 0.22), 0.218, 0.302))
      return occlusion * (0.8 + 0.2 * Math.cos(angle))
    }
    const at: Sample = (u,v,p) => surface(u,v,0,p)
    const span = runner ? 0.44 : cuff ? 0.38 : 1.93
    s.add(cloth(80, runner || cuff ? 14 : 50, at, 2*wide, span), mat, pos)
    for (const end of [0,1]) {
      s.add(cloth(80, 5, (u,v,p) => surface(u,end,Math.PI * (end ? v : 1-v),p), 2*wide, Math.PI*radius), mat, pos)
    }
    for (const edge of [0,1]) {
      const n = runner || cuff ? 14 : 50
      s.add(cloth(3, n, (u,v,p) => {
        const a = Math.PI * (edge ? u : 1-u)
        const shade = surface(edge,v,a,p)
        p.y -= Math.sin(a) * radius
        return shade
      }, Math.PI*radius, span), mat, pos)
    }
    for (const v of runner ? [0.064,0.105,0.892,0.944] : cuff ? [0.857,0.911] : [0.976]) {
      s.add(cord((u,p) => { at(u,v,p) }, 80, runner ? 0.0035 : 0.0028), m.piping, pos)
    }
    if (!runner) continue
    // 两侧垂下的小束流苏，略有长短差。
    for (const edge of [0,1]) for (let i = 0; i < 21; i++) {
      const p = new THREE.Vector3()
      at(edge, (i + 0.5) / 21, p)
      const h = 0.051 + 0.009 * Math.sin(i * 12.3 + edge)
      s.cylinder(m.piping, [pos[0] + p.x, p.y-h/2, pos[2]+p.z], 0.003, h, 0.0019, [0.131 * Math.sin(i),0,0])
    }
  }
}

const rugWidth = 3.29, rugDepth = 2.93, rugZ = -5.195

// 仅生成一次的短绒地毯。靠近木底座与长凳脚的位置把接触阴影织入底色。
let carpet: THREE.MeshStandardMaterial | undefined
function rugMaterial() {
  if (carpet) return carpet
  const n = 640
  const { ctx, canvas } = makeCanvas(n,n)
  const rng = createRng(122519)
  ctx.fillStyle = '#bdaa94'
  ctx.fillRect(0,0,n,n)
  ctx.save()
  ctx.scale(n/rugWidth,n/rugDepth)
  ctx.translate(rugWidth/2,rugDepth/2)
  ctx.strokeStyle = '#eee0ca'
  ctx.lineWidth = 0.006
  for (const k of [0.064,0.081,0.112]) {
    ctx.beginPath()
    ctx.roundRect(-rugWidth/2+k,-rugDepth/2+k,rugWidth-2*k,rugDepth-2*k,0.067)
    ctx.stroke()
  }
  for (const dx of [-0.76, 0.76]) {
    ctx.strokeStyle = '#806c573b'
    ctx.lineWidth = 0.0035
    for (let i=0;i<18;i++) {
      ctx.beginPath()
      ctx.arc(dx,-0.34,1.04 + i*0.032,0.33,Math.PI - 0.33)
      ctx.stroke()
    }
  }
  function shade(x:number,z:number,w:number,d:number,ink:string,blur:number) {
    ctx.fillStyle = ctx.shadowColor = ink
    ctx.shadowBlur = blur*n/rugWidth
    ctx.fillRect(x-w/2,z-rugZ-d/2,w,d)
  }
  shade(0,-6.225,2.08,2.064,'#312219a1',0.29)
  shade(0,-6.225,1.99,1.98,'#3122199e',0.092)
  shade(0,-4.5,1.433,0.366,'#38291b45',0.18)
  for (const d of [-1,1]) for (const b of [-1,1]) shade(0.61*d,-4.5+0.165*b,0.041,0.041,'#261a13eb',0.046)
  ctx.restore()
  const pixels = ctx.getImageData(0,0,n,n)
  for (let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k = (j*n+i)*4
    const grain = (rng()-0.5)*22 + (j%2 ? 4 : -4)
    for (let c=0;c<3;c++) pixels.data[k+c] += grain
  }
  ctx.putImageData(pixels,0,0)
  const map = toTexture(canvas, { colorSpace:THREE.SRGBColorSpace })
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
  return carpet = new THREE.MeshStandardMaterial({
    map, bumpMap:getTextures().knitFine.bumpMap, bumpScale:0.0015, roughness:0.98,
  })
}

function rug(s: BedroomSet, x: number) {
  const a = rugWidth/2, b = rugDepth/2, r = 0.089
  const shape = new THREE.Shape()
  shape.moveTo(a-r,b)
  shape.quadraticCurveTo(a,b,a,b-r)
  shape.lineTo(a,-b+r)
  shape.quadraticCurveTo(a,-b,a-r,-b)
  shape.lineTo(-a+r,-b)
  shape.quadraticCurveTo(-a,-b,-a,-b+r)
  shape.lineTo(-a,b-r)
  shape.quadraticCurveTo(-a,b,-a+r,b)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {depth:0.02, bevelThickness:0.004, bevelSize:0.004, bevelSegments:2})
  const { uv,position } = geo.attributes
  for (let i=0; i<uv.count; i++)
    uv.setXY(i,position.getX(i)/rugWidth + 0.5,position.getY(i)/rugDepth + 0.5)
  s.add(geo,rugMaterial(),[x,0.004,rugZ],[-Math.PI/2,0,0])
}

// 拖鞋的鞋头与后跟共用同一条鞋底轮廓，包边紧贴拱起的鞋面。
function slippers(s: BedroomSet, x: number, side: number) {
  const { m } = s
  const size = side > 0 ? 0.93 : 1
  const width = (t: number) => 0.063 * size * Math.max(0, Math.sin(t * Math.PI)) ** 0.38 * (0.83 + 0.23 * t)
  const depth = (t: number) => 0.292 * size * (0.5 - t)
  const sole = new THREE.Shape()
  sole.moveTo(0,-depth(0))
  for (let i=1;i<=32;i++) sole.lineTo(width(i/32),-depth(i/32))
  for (let i=31;i>=0;i--) sole.lineTo(-width(i/32),-depth(i/32))
  sole.closePath()
  const upper = (u: number, v: number, p: THREE.Vector3) => {
    const a = (u-0.5) * Math.PI
    const t = 0.435 + 0.565*v
    const h = 0.091 * size * Math.cos(a) * (1-v ** 1.75) ** 0.6
    p.set(width(t) * Math.sin(a), 0.017+h, depth(t) + 0.012*Math.cos(a)*(1-v))
  }
  for (const foot of [-1,1]) {
    const px = x + side * 1.109 + foot * 0.077
    const z = (side < 0 ? -4.31 : -4.895) + foot * 0.021
    const base: Point = [px, rugTop + 0.003, z]
    const turn: Point = [0, 0.084*side - 0.067*foot, 0]
    const geo = new THREE.ExtrudeGeometry(sole, { depth:0.015, bevelSize:0.003, bevelThickness:0.003, bevelSegments:2 })
    s.add(geo.rotateX(-Math.PI/2), m.piping, base, turn)
    s.add(new ParametricGeometry(upper, 18, 16), side > 0 ? m.sienna : m.ink, base, turn)
    s.add(cord((u,p) => upper(u,0,p), 22, 0.006), m.linen, base, turn)
    s.shadow(px,z,0.238,0.416,rugTop+0.001)
  }
}

function bench(s: BedroomSet, x: number) {
  const { m } = s
  s.box(m.oak, [x,0.224,-4.5], [1.478,0.08,0.431], 0.035)
  s.box(m.sand, [x,0.334,-4.5], [1.53,0.194,0.487], 0.083)
  for (const a of [-1,1]) {
    for (const b of [-1,1]) {
      const px = x + a * 0.61, pz = -4.5 + b * 0.165
      s.cylinder(m.bronze, [px,0.122,pz], 0.018, 0.188, 0.023)
      s.cylinder(m.woodDark, [px,0.036,pz], 0.021, 0.014)
    }
    s.add(cord((t,p) => {
      const u = t * tau
      const signed = (v: number) => Math.sign(v) * Math.abs(v) ** 0.22
      p.set(0.753 * signed(Math.cos(u)), 0.334 + a*0.053, 0.232 * signed(Math.sin(u)))
    }, 96, 0.0027, true), m.piping, [x,0,-4.5])
  }
}

export function masterBed(s: BedroomSet, x: number, z: number) {
  const { m } = s
  rug(s, x)
  s.box(m.woodDark, [x,0.106,z+1.06], [1.79,0.166,1.88], 0.025)
  s.box(m.led, [x,0.137,z+1.995], [1.76,0.012,0.02])
  s.box(m.sand, [x,0.254,z+1.045], [2.074,0.205,2.15], 0.066)
  s.box(m.linen, [x,0.449,z+1.034], [2,0.201,2.078], 0.072)
  for (const d of [-1,1]) {
    pillow(s, x + d*0.476, z+0.225, 0.925, 0.552, m.linen, -0.27, -d*0.064)
    pillow(s, x + d*0.438, z+0.417, 0.657, 0.329, d > 0 ? m.sienna : m.ink, -0.21, -d*0.096)
    slippers(s, x, d)
  }
  bedding(s, [x,0,z])
  bench(s, x)
}

/** 床头的小座钟停在 12 点 25 分，与另一边的门牌呼应。 */
export function bedsideClock(s: BedroomSet, x: number, z: number) {
  const { m } = s
  const yaw = 0.36
  const at = (u: number, h: number, d: number): Point =>
    [x + u * Math.cos(yaw) + d * Math.sin(yaw), 0.785 + h, z - u * Math.sin(yaw) + d * Math.cos(yaw)]
  s.shadow(x,z,0.5,0.39,0.625)
  s.box(m.ink, at(0,-0.144,0), [0.304,0.034,0.205], 0.005, [0,0.174,0])
  s.box(m.paper, at(0,-0.144,0.003), [0.299,0.024,0.207], 0.002, [0,0.174,0])
  s.box(m.bronze, at(0,-0.115,0), [0.157,0.024,0.087], 0.008, [0,yaw,0])
  s.add(new THREE.CylinderGeometry(0.106,0.106,0.052,48).rotateX(Math.PI / 2), m.woodDark, at(0,0,0), [0,yaw,0])
  s.add(new THREE.CircleGeometry(0.101,48), m.paper, at(0,0,0.027), [0,yaw,0])
  s.add(new THREE.TorusGeometry(0.102,0.005,6,48), m.bronze, at(0,0,0.028), [0,yaw,0])
  for (let i=0;i<12;i++) {
    const a = tau * i / 12
    s.box(m.bronze, at(0.083 * Math.sin(a),0.083 * Math.cos(a),0.028),
      [0.004, i%3 ? 0.009 : 0.016, 0.0015], 0, [0,yaw,-a])
  }
  for (const [a,r,d] of [[25*tau/720,0.047,0.031],[25*tau/60,0.071,0.035]]) {
    s.box(m.woodDark, at(r/2*Math.sin(a),r/2*Math.cos(a),d), [0.005,r,0.002], 0, [0,yaw,-a])
  }
  s.ellipse(m.bronze, at(0,0,0.036), [0.007,0.007,0.004], [0,yaw,0])
}
