import * as THREE from 'three'
import { addGrain, createRng, fbm, gray, makeCanvas, toTexture } from './canvasKit'

export type PBRSet = {
  map: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
}

function finalize(
  color: HTMLCanvasElement,
  rough: HTMLCanvasElement,
  bump: HTMLCanvasElement,
  repeat: [number, number],
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
): PBRSet {
  return {
    map: toTexture(color, { repeat, colorSpace }),
    roughnessMap: toTexture(rough, { repeat }),
    bumpMap: toTexture(bump, { repeat }),
  }
}

/**
 * 轴切白橡木。每块长板的导管、年轮和髓射线分别取样，三张图共用木纹坐标。
 * 通缝位于相邻板的不同位置，贴图左右接缝落在同一块长板内。
 */
function timber(size: number, rows: number, repeat: [number, number], seed: number) {
  const parquet = rows > 1
  const width = parquet ? size*2 : size
  const height = size
  const maps = Array.from({ length: 3 }, () => makeCanvas(width, height))
  const images = maps.map(({ctx}) => ctx.createImageData(width, height))
  const [color, rough, bump] = images.map((img) => img.data)
  const rng = createRng(seed)
  const rowHeight = height/rows
  const grain = new Float32Array(2048)
  for (let i=0;i<grain.length;i++) grain[i] = rng() - 0.5
  for (let row=0;row<rows;row++) {
    const offset = Math.floor(width*(row*0.37+0.09*rng()))
    const phase = rng()*Math.PI*2
    const cast = [rng()*13-6, rng()*14-7, rng()*16-8]
    const core = rowHeight*(0.22+0.51*rng())
    const wide = parquet ? 1 : 0.28
    for (let x=0;x<width;x++) {
      const u = x/width*Math.PI*2
      const bend = Math.sin(2*u+phase)*1.6 + Math.cos(3*u-phase)*1.3 + Math.sin(7*u)*0.48
      const wave = Math.cos(u+phase)
      const joint = parquet ? ((x+offset)%width)*3/width : 0.5
      const edge = Math.min(joint%1,1-joint%1)*width/3
      const tone = parquet ? cast[Math.floor(joint)] : 0
      for (let j=0;j<rowHeight;j++) {
        const y = row*rowHeight+j
        const idx = (y*width+x)*4
        const along = (j-core)*wide
        const swirl = (1+wave)*39 / (3.5+Math.abs(along))
        const fiber = along + bend + swirl + grain[(x*5+y*351)&2047]*0.44
        const cut = Math.abs(Math.sin(fiber*0.48 + 0.27*wave))
        const streak = grain[(Math.floor(fiber*2.4)+row*87)&2047]
        const pores = grain[(x*79+y*163+Math.floor(fiber*3.2))&2047]
        const ring = Math.max(0,1-5*cut)
        const detail = streak*13+pores*8-ring*11 - (pores>0.44 ? 13 : 0)
        const gap = parquet ? Math.max(0,1-Math.min(edge,j)*0.9) : 0
        const light = tone+detail - gap*52+wave*1.7
        color[idx] = (parquet ? 179 : 222)+light
        color[idx+1] = (parquet ? 143 : 213)+light
        color[idx+2] = (parquet ? 111 : 201)+light*0.89
        rough[idx] = rough[idx+1] = rough[idx+2] = 136 - detail*1.35 + gap*61 + tone
        bump[idx] = bump[idx+1] = bump[idx+2] = 158 + detail*1.9-gap*112
        color[idx+3] = rough[idx+3] = bump[idx+3] = 255
      }
    }
  }
  maps.forEach(({ctx},i) => ctx.putImageData(images[i],0,0))
  const result = finalize(maps[0].canvas,maps[1].canvas,maps[2].canvas,repeat)
  if (parquet) {
    for (const map of Object.values(result)) {
      map.rotation = Math.PI/2
      map.repeat.x *= 0.5
    }
  }
  return result
}

export function createWoodFloorTextures(repeat: [number, number] = [1,1]): PBRSet {
  return timber(1024, 16, repeat, 20191225)
}

/** 奶白墙漆：中性亮度贴图，颜色由材质 color 决定，带细腻滚筒肌理 */
export function createWallPaintTextures(repeat: [number, number] = [4, 2]): PBRSet {
  const size = 512
  const c = makeCanvas(size, size)
  const r = makeCanvas(size, size)
  const b = makeCanvas(size, size)
  const img = c.ctx.createImageData(size, size)
  const bump = b.ctx.createImageData(size, size)
  const rough = r.ctx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x / 46, y / 46, 4, 3)
      const fine = fbm(x / 5, y / 5, 2, 9)
      const v = 232 + (n - 0.5) * 16 + (fine - 0.5) * 9
      const i = (y * size + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v))
      img.data[i + 3] = 255
      const bv = 128 + (n - 0.5) * 50 + (fine - 0.5) * 60
      bump.data[i] = bump.data[i + 1] = bump.data[i + 2] = Math.max(0, Math.min(255, bv))
      bump.data[i + 3] = 255
      const rv = 215 + (n - 0.5) * 30
      rough.data[i] = rough.data[i + 1] = rough.data[i + 2] = Math.max(0, Math.min(255, rv))
      rough.data[i + 3] = 255
    }
  }
  c.ctx.putImageData(img, 0, 0)
  b.ctx.putImageData(bump, 0, 0)
  r.ctx.putImageData(rough, 0, 0)
  return finalize(c.canvas, r.canvas, b.canvas, repeat)
}

/** 通用木纹（家具、门、窗框）：中性偏暖，颜色由材质 color 决定 */
export function createWoodTextures(repeat: [number, number] = [1, 1], seed = 5): PBRSet {
  return timber(512, 1, repeat, seed)
}

/** 针织毛线肌理（毛毯、抱枕、地毯）：中性亮度，颜色由材质 color 决定 */
export function createKnitTextures(repeat: [number, number] = [4, 4]): PBRSet {
  const size = 512
  const c = makeCanvas(size, size)
  const r = makeCanvas(size, size)
  const b = makeCanvas(size, size)
  c.ctx.fillStyle = '#e9e4dc'
  c.ctx.fillRect(0, 0, size, size)
  r.ctx.fillStyle = gray(0.92)
  r.ctx.fillRect(0, 0, size, size)
  b.ctx.fillStyle = gray(0.35)
  b.ctx.fillRect(0, 0, size, size)

  const cols = 16
  const rows = 20
  const cw = size / cols
  const rh = size / rows
  const drawStitch = (ctx: CanvasRenderingContext2D, style: string, lineWidth: number) => {
    ctx.strokeStyle = style
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    for (let row = -1; row <= rows; row++) {
      for (let col = -1; col <= cols; col++) {
        const cx = col * cw + cw / 2
        const cy = row * rh + rh / 2
        ctx.beginPath()
        ctx.moveTo(cx - cw * 0.38, cy - rh * 0.4)
        ctx.quadraticCurveTo(cx - cw * 0.05, cy + rh * 0.2, cx, cy + rh * 0.45)
        ctx.quadraticCurveTo(cx + cw * 0.05, cy + rh * 0.2, cx + cw * 0.38, cy - rh * 0.4)
        ctx.stroke()
      }
    }
  }
  drawStitch(c.ctx, 'rgba(255, 255, 255, 0.85)', 5.5)
  drawStitch(c.ctx, 'rgba(120, 108, 96, 0.35)', 1.5)
  drawStitch(b.ctx, 'rgba(255, 255, 255, 0.9)', 6)
  addGrain(c.ctx, size, size, 10, 21)
  addGrain(b.ctx, size, size, 18, 22)
  return finalize(c.canvas, r.canvas, b.canvas, repeat)
}

/** 松针簇：深浅松绿渐变，用于圣诞树枝叶 */
export function createPineTextures(repeat: [number, number] = [1, 1]): PBRSet {
  const size = 512
  const rng = createRng(404)
  const c = makeCanvas(size, size)
  const r = makeCanvas(size, size)
  const b = makeCanvas(size, size)
  c.ctx.fillStyle = '#1d4028'
  c.ctx.fillRect(0, 0, size, size)
  r.ctx.fillStyle = gray(0.78)
  r.ctx.fillRect(0, 0, size, size)
  b.ctx.fillStyle = gray(0.3)
  b.ctx.fillRect(0, 0, size, size)

  for (let i = 0; i < 2600; i++) {
    const x = rng() * size
    const y = rng() * size
    const len = 14 + rng() * 26
    const angle = (rng() - 0.5) * 0.9 + Math.PI / 2
    const hue = 128 + rng() * 26
    const light = 16 + rng() * 26
    c.ctx.strokeStyle = `hsla(${hue}, ${38 + rng() * 22}%, ${light}%, ${0.55 + rng() * 0.4})`
    c.ctx.lineWidth = 1 + rng() * 1.6
    c.ctx.beginPath()
    c.ctx.moveTo(x, y)
    c.ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len)
    c.ctx.stroke()

    b.ctx.strokeStyle = `rgba(255, 255, 255, ${0.15 + rng() * 0.4})`
    b.ctx.lineWidth = 1.4
    b.ctx.beginPath()
    b.ctx.moveTo(x, y)
    b.ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len)
    b.ctx.stroke()
  }
  addGrain(c.ctx, size, size, 14, 41)
  return finalize(c.canvas, r.canvas, b.canvas, repeat)
}

/** 纸张肌理（信封、卡片、日记本）：中性亮度 */
export function createPaperTextures(repeat: [number, number] = [1, 1]): PBRSet {
  const size = 256
  const rng = createRng(61)
  const c = makeCanvas(size, size)
  const r = makeCanvas(size, size)
  const b = makeCanvas(size, size)
  c.ctx.fillStyle = '#f4eee2'
  c.ctx.fillRect(0, 0, size, size)
  r.ctx.fillStyle = gray(0.9)
  r.ctx.fillRect(0, 0, size, size)
  b.ctx.fillStyle = gray(0.5)
  b.ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 260; i++) {
    const x = rng() * size
    const y = rng() * size
    const len = 6 + rng() * 18
    const angle = rng() * Math.PI
    c.ctx.strokeStyle = `rgba(150, 130, 100, ${0.05 + rng() * 0.08})`
    c.ctx.lineWidth = 0.7
    c.ctx.beginPath()
    c.ctx.moveTo(x, y)
    c.ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len)
    c.ctx.stroke()
  }
  addGrain(b.ctx, size, size, 20, 62)
  return finalize(c.canvas, r.canvas, b.canvas, repeat)
}
