import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createRng, makeCanvas, toTexture } from '../../textures/canvasKit'
import { getTextures } from '../assets'
import type { Furniture, Position } from './dayFurniture'

// 石材一半的宽度、含台面切料在内的整板高度，均以米计。
const half = 1.474
const full = 2.89
const bottom = 0.504
const top = 2.852

/** 沿主脉的浅灰沉积、局部金线和石英碎斑。两片墙板翻开安装，中心纹理对接。 */
function marble() {
  const w = 512, h = 960
  const color = makeCanvas(w, h)
  const surface = makeCanvas(w, h)
  const base = color.ctx.createImageData(w, h)
  const packed = surface.ctx.createImageData(w, h)
  const random = createRng(20191225)
  const field = Float32Array.from({ length: 256 * 256 }, () => random() - 0.5)
  const blend = (t: number) => t * t * (3 - 2 * t)
  function noise(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y)
    const a = blend(x - i), b = blend(y - j)
    const p = (j & 255) * 256, q = ((j + 1) & 255) * 256
    const l = i & 255, r = (i + 1) & 255
    return (1 - b) * ((1 - a) * field[p+l] + a * field[p+r]) +
      b * ((1 - a) * field[q+l] + a * field[q+r])
  }
  const band = (v: number) => Math.abs(v - Math.round(v))
  for (let j = 0; j < h; j++) {
    const y = full * (1 - (j + 0.5) / h)
    for (let i = 0; i < w; i++) {
      const x = half * (i + 0.5) / w
      const warp = noise(x * 2.7, y * 2.2)
      const vein = noise(x * 7 + warp, y * 8 + warp)
      const mineral = noise(x * 27, y * 33 + 2 * vein)
      const grit = noise(x * 111 + 2 * mineral, y * 96)
      const dust = random() - 0.5
      const line = y + warp * 0.32 + vein * 0.113 + mineral * 0.034 + grit * 0.013
      const main = band((line + 0.395 * x - 0.148) / 0.638)
      const fork = band((line - 0.271 * x + 0.17 * vein) / 0.43)
      const smoke = Math.max(0, 1 - main * 7) ** 2
      const filament = Math.max(0, 1 - main * 77)
      const fine = Math.max(0, 1 - fork * 92)
      const gold = Math.max(0, vein + 0.43 * warp) * (filament + 0.82 * smoke)
      const shade = (smoke * 27 + filament * 55 + fine * 26) * (0.66 + mineral + 0.28 * grit)
      const c = 226 + 21 * warp + 13 * vein + 10 * mineral + 7 * grit + 7 * dust - shade
      const k = 4 * (j * w + i)
      base.data[k] = c + 19 * gold
      base.data[k+1] = c - 6 - 12 * gold
      base.data[k+2] = c - 16 - 36 * gold + 0.18 * shade
      base.data[k+3] = 255

      // 一张线性贴图同时储存环境遮蔽和抛光粗糙度。下方的余料铺在柜顶。
      const dx = Math.max(0, x - 1.424)
      const dy = Math.max(0, Math.abs(y - 1.5) - 0.808)
      const contact = y < 0.49
        ? 0.34 * Math.exp(-Math.abs(y - 0.387) / 0.034)
        : 0.49 * Math.exp(-Math.sqrt(dx * dx + dy * dy) / 0.052) +
          0.35 * Math.exp(-Math.abs(y - bottom) / 0.036)
      packed.data[k] = 255 * (1 - contact)
      packed.data[k+1] = 103 + 13 * mineral + 14 * dust + 0.58 * shade
      packed.data[k+3] = 255
    }
  }
  color.ctx.putImageData(base, 0, 0)
  surface.ctx.putImageData(packed, 0, 0)
  const map = toTexture(color.canvas, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 })
  const finish = toTexture(surface.canvas, { anisotropy: 4 })
  for (const t of [map, finish]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return new THREE.MeshStandardMaterial({
    map, aoMap: finish, roughnessMap: finish, roughness: 0.93, bumpMap: map, bumpScale: 0.00042,
  })
}

// 纵向格栅与横向抽屉沿各自的开料方向展开，避免每扇柜门都重复同一段木纹。
function walnut() {
  const { map, roughnessMap, bumpMap } = getTextures().wood
  return new THREE.MeshStandardMaterial({
    map, roughnessMap, bumpMap, color: '#99705a', bumpScale: 0.0011, roughness: 0.87,
  })
}

function slab(f: Furniture, mat: THREE.Material, center: Position, size: Position, bevel: number,
  project: (x: number, y: number, z: number) => [number, number]) {
  const geo = new RoundedBoxGeometry(...size, 1, bevel)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const x = center[0] + position.getX(i)
    const y = center[1] + position.getY(i)
    const z = center[2] + position.getZ(i)
    uv.setXY(i, ...project(x, y, z))
  }
  f.put(mat, geo, center)
}

let palette: ReturnType<typeof makePalette> | undefined
function makePalette() {
  return {
    stone: marble(), timber: walnut(),
    trim: new THREE.MeshStandardMaterial({ color: '#e0c19a', roughness: 0.31, metalness: 0.78 }),
  }
}

/** 电视墙局部坐标。屏幕后方岩板面在 92mm，柜顶标高 500mm。 */
export function cinemaJoinery(f: Furniture, strip: THREE.Material) {
  const { stone, timber, trim } = palette ??= makePalette()
  const { m } = f
  f.block(m.woodDark, [0, 1.618, 0.021], [3.04, 3.2, 0.041])
  // 墙板内退的暗缝与香槟金收边。
  f.block(m.dark, [0, 1.672, 0.052], [2.974, 2.387, 0.023])
  for (const side of [-1, 1]) {
    f.block(trim, [1.506 * side, 1.62, 0.054], [0.009, 3.196, 0.029])
    f.block(trim, [1.481 * side, (bottom + top) / 2, 0.069], [0.004, top - bottom, 0.027])
    slab(f, stone, [side * (half + 0.0015) / 2, (bottom + top) / 2, 0.077],
      [half - 0.0015, top - bottom, 0.03], 0.0022,
      (x, y, z) => {
        const setback = 0.092 - z
        return [(side * x + (side * x < half / 2 ? setback : -setback)) / half, y / full]
      })
  }
  // 格栅在岩板背后的灯槽处止口，槽底和柜底都内藏灯带。
  for (let i = 0; i < 42; i++) {
    slab(f, timber, [(i - 20.5) * 0.071, 3.042, 0.053], [0.057, 0.351, 0.024], 0.0026,
      (x, y, z) => [0.64 * y + i * 0.167, x * 1.19 + z])
  }
  f.block(strip, [0, 2.855, 0.069], [2.907, 0.006, 0.016])
  f.block(trim, [0, 2.856, 0.085], [2.931, 0.008, 0.004])
  f.block(m.dark, [0, 0.32, 0.235], [2.965, 0.28, 0.4], 0.005)
  slab(f, stone, [0, 0.482, 0.25], [3, 0.036, 0.418], 0.005,
    (x, y, z) => [0.5 + x / 3, (0.459 - z + 0.5 - y + 0.018) / full])
  f.block(trim, [0, 0.461, 0.434], [2.964, 0.005, 0.033])
  f.block(strip, [0, 0.178, 0.346], [2.806, 0.006, 0.014])
  // 柜门顶端留指槽，内凹金属拉手和顶板之间保留一道阴影。
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.74
    slab(f, timber, [x, 0.31, 0.445], [0.735, 0.256, 0.022], 0.003,
      (a, y, z) => [(a + 1.5) / 3, (y - 0.182 + z - 0.435) * 2.65])
    f.block(trim, [x, 0.44, 0.443], [0.727, 0.005, 0.012], 0.001)
  }
  for (const side of [-1, 1]) {
    slab(f, timber, [side * 1.488, 0.32, 0.245], [0.012, 0.28, 0.417], 0.003,
      (x, y, z) => [side * z * 0.67 + x, (y - 0.18) * 2.65])
  }
}
