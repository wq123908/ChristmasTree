import * as THREE from 'three'
import {
  createBrickTextures,
  createKnitTextures,
  createPaperTextures,
  createPineTextures,
  createRoundRugTextures,
  createWallPaintTextures,
  createWoodFloorTextures,
  createWoodTextures,
} from '../textures/surfaces'

/** 程序化纹理只在浏览器端生成一次，全场景共享 */
function build() {
  const woodVert = createWoodTextures([1, 1], 5)
  for (const tex of [woodVert.map, woodVert.roughnessMap, woodVert.bumpMap]) {
    tex.rotation = Math.PI / 2
  }
  return {
    floor: createWoodFloorTextures([1, 1]),
    wall: createWallPaintTextures([1, 1]),
    ceiling: createWallPaintTextures([1, 1]),
    wood: createWoodTextures([1, 1], 5),
    woodVert,
    woodFine: createWoodTextures([2, 2], 9),
    knit: createKnitTextures([3, 3]),
    knitFine: createKnitTextures([10, 10]),
    brick: createBrickTextures([1, 1]),
    pine: createPineTextures([1, 1]),
    roundRug: createRoundRugTextures(),
    paper: createPaperTextures([1, 1]),
  }
}

let cache: ReturnType<typeof build> | null = null

export function getTextures() {
  if (!cache) cache = build()
  return cache
}

/** 生成柔和的径向光晕贴图（星芒、光晕、光斑共用） */
let glowCache: THREE.CanvasTexture | null = null
export function getGlowTexture() {
  if (glowCache) return glowCache
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
  grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.65)')
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.18)')
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  glowCache = new THREE.CanvasTexture(canvas)
  glowCache.colorSpace = THREE.SRGBColorSpace
  return glowCache
}

/** 锐利的十字星芒贴图：细长光芒 + 小光核，用于树顶星等需要「精致星芒」的地方 */
let starburstCache: THREE.CanvasTexture | null = null
export function getStarburstTexture() {
  if (starburstCache) return starburstCache
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const c = size / 2
  const ray = (angle: number, length: number, width: number, alpha: number) => {
    ctx.save()
    ctx.translate(c, c)
    ctx.rotate(angle)
    const grad = ctx.createLinearGradient(-length, 0, length, 0)
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)')
    grad.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`)
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.ellipse(0, 0, length, width, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ray(0, c * 0.98, 2.4, 1)
  ray(Math.PI / 2, c * 0.98, 2.4, 1)
  ray(Math.PI / 4, c * 0.5, 1.5, 0.55)
  ray(-Math.PI / 4, c * 0.5, 1.5, 0.55)
  const core = ctx.createRadialGradient(c, c, 0, c, c, c * 0.26)
  core.addColorStop(0, 'rgba(255, 255, 255, 1)')
  core.addColorStop(0.3, 'rgba(255, 255, 255, 0.5)')
  core.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = core
  ctx.fillRect(0, 0, size, size)
  starburstCache = new THREE.CanvasTexture(canvas)
  starburstCache.colorSpace = THREE.SRGBColorSpace
  return starburstCache
}
