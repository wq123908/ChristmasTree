import * as THREE from 'three'

/** 可复现的伪随机数（mulberry32），保证每次生成的纹理一致 */
export function createRng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  return { canvas, ctx }
}

const hash2 = (x: number, y: number, seed: number) => {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  h = h ^ (h >>> 16)
  return ((h >>> 0) % 100000) / 100000
}

/** 平滑的二维值噪声，返回 0~1 */
export function valueNoise(x: number, y: number, seed = 1) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash2(xi, yi, seed)
  const b = hash2(xi + 1, yi, seed)
  const c = hash2(xi, yi + 1, seed)
  const d = hash2(xi + 1, yi + 1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** 分形噪声（多倍频叠加），返回 0~1 */
export function fbm(x: number, y: number, octaves = 4, seed = 1) {
  let amp = 0.5
  let freq = 1
  let sum = 0
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + i * 17)
    norm += amp
    amp *= 0.5
    freq *= 2
  }
  return sum / norm
}

export type TextureOptions = {
  repeat?: [number, number]
  colorSpace?: THREE.ColorSpace
  anisotropy?: number
}

export function toTexture(canvas: HTMLCanvasElement, options: TextureOptions = {}) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(options.repeat?.[0] ?? 1, options.repeat?.[1] ?? 1)
  tex.colorSpace = options.colorSpace ?? THREE.NoColorSpace
  tex.anisotropy = options.anisotropy ?? 8
  tex.needsUpdate = true
  return tex
}

/** 给灰度画布叠加逐像素噪声，用于粗糙度/凹凸的细腻颗粒 */
export function addGrain(ctx: CanvasRenderingContext2D, width: number, height: number, amount: number, seed = 7) {
  const img = ctx.getImageData(0, 0, width, height)
  const rng = createRng(seed)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * amount
    d[i] = Math.min(255, Math.max(0, d[i] + n))
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n))
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n))
  }
  ctx.putImageData(img, 0, 0)
}

export function gray(v: number) {
  const c = Math.max(0, Math.min(255, Math.round(v * 255)))
  return `rgb(${c},${c},${c})`
}
