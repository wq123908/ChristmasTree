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

/** 暖色橡木长条地板：木纹、拼缝、轻微色差 */
export function createWoodFloorTextures(repeat: [number, number] = [3, 3]): PBRSet {
  const size = 1024
  const rows = 8
  const rowH = size / rows
  const rng = createRng(20251204)
  const c = makeCanvas(size, size)
  const r = makeCanvas(size, size)
  const b = makeCanvas(size, size)

  c.ctx.fillStyle = '#b58758'
  c.ctx.fillRect(0, 0, size, size)
  r.ctx.fillStyle = gray(0.5)
  r.ctx.fillRect(0, 0, size, size)
  b.ctx.fillStyle = gray(0.55)
  b.ctx.fillRect(0, 0, size, size)

  for (let row = 0; row < rows; row++) {
    const y = row * rowH
    const joints = [rng() * size, (rng() * size + size * 0.45) % size].sort((p, q) => p - q)
    const segments = [
      [0, joints[0]],
      [joints[0], joints[1]],
      [joints[1], size],
    ] as const

    for (const [x0, x1] of segments) {
      const hue = 29 + (rng() - 0.5) * 6
      const sat = 24 + (rng() - 0.5) * 8
      const light = 56 + (rng() - 0.5) * 10
      c.ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`
      c.ctx.fillRect(x0, y, x1 - x0, rowH)
      r.ctx.fillStyle = gray(0.42 + rng() * 0.16)
      r.ctx.fillRect(x0, y, x1 - x0, rowH)

      // 木纹：沿木板方向的细长波纹
      const lines = 26
      for (let i = 0; i < lines; i++) {
        const ly = y + rng() * rowH
        const amp = 1.5 + rng() * 4
        const freq = 0.004 + rng() * 0.008
        const phase = rng() * Math.PI * 2
        const alpha = 0.05 + rng() * 0.12
        c.ctx.strokeStyle = `rgba(72, 42, 18, ${alpha})`
        c.ctx.lineWidth = 0.6 + rng() * 1.4
        b.ctx.strokeStyle = `rgba(0, 0, 0, ${alpha * 0.8})`
        b.ctx.lineWidth = c.ctx.lineWidth
        c.ctx.beginPath()
        b.ctx.beginPath()
        for (let x = x0; x <= x1; x += 16) {
          const yy = ly + Math.sin(x * freq + phase) * amp
          if (x === x0) {
            c.ctx.moveTo(x, yy)
            b.ctx.moveTo(x, yy)
          } else {
            c.ctx.lineTo(x, yy)
            b.ctx.lineTo(x, yy)
          }
        }
        c.ctx.stroke()
        b.ctx.stroke()
      }

      // 偶尔出现的木节
      if (rng() < 0.35) {
        const kx = x0 + (x1 - x0) * (0.2 + rng() * 0.6)
        const ky = y + rowH * (0.3 + rng() * 0.4)
        const grad = c.ctx.createRadialGradient(kx, ky, 1, kx, ky, 16)
        grad.addColorStop(0, 'rgba(60, 34, 16, 0.55)')
        grad.addColorStop(1, 'rgba(60, 34, 16, 0)')
        c.ctx.fillStyle = grad
        c.ctx.beginPath()
        c.ctx.ellipse(kx, ky, 22, 9, 0, 0, Math.PI * 2)
        c.ctx.fill()
      }

      // 端头拼缝
      c.ctx.fillStyle = 'rgba(48, 28, 12, 0.75)'
      c.ctx.fillRect(x1 - 1.5, y, 3, rowH)
      b.ctx.fillStyle = gray(0.12)
      b.ctx.fillRect(x1 - 1.5, y, 3, rowH)
      r.ctx.fillStyle = gray(0.9)
      r.ctx.fillRect(x1 - 1.5, y, 3, rowH)
    }

    // 行间拼缝
    c.ctx.fillStyle = 'rgba(46, 26, 12, 0.8)'
    c.ctx.fillRect(0, y, size, 3)
    b.ctx.fillStyle = gray(0.1)
    b.ctx.fillRect(0, y, size, 3)
    r.ctx.fillStyle = gray(0.92)
    r.ctx.fillRect(0, y, size, 3)
  }

  addGrain(c.ctx, size, size, 10, 11)
  addGrain(r.ctx, size, size, 22, 12)
  return finalize(c.canvas, r.canvas, b.canvas, repeat)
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
  const size = 512
  const rng = createRng(seed)
  const c = makeCanvas(size, size)
  const r = makeCanvas(size, size)
  const b = makeCanvas(size, size)
  c.ctx.fillStyle = '#d9d2c8'
  c.ctx.fillRect(0, 0, size, size)
  r.ctx.fillStyle = gray(0.48)
  r.ctx.fillRect(0, 0, size, size)
  b.ctx.fillStyle = gray(0.5)
  b.ctx.fillRect(0, 0, size, size)

  for (let i = 0; i < 150; i++) {
    const y = rng() * size
    const amp = 2 + rng() * 7
    const freq = 0.005 + rng() * 0.012
    const phase = rng() * Math.PI * 2
    const alpha = 0.05 + rng() * 0.16
    const width = 0.6 + rng() * 2.2
    for (const [ctx, style] of [
      [c.ctx, `rgba(96, 70, 48, ${alpha})`],
      [b.ctx, `rgba(0, 0, 0, ${alpha * 0.7})`],
      [r.ctx, `rgba(255, 255, 255, ${alpha * 0.5})`],
    ] as const) {
      ctx.strokeStyle = style
      ctx.lineWidth = width
      ctx.beginPath()
      for (let x = 0; x <= size; x += 12) {
        const yy = y + Math.sin(x * freq + phase) * amp
        if (x === 0) ctx.moveTo(x, yy)
        else ctx.lineTo(x, yy)
      }
      ctx.stroke()
    }
  }
  addGrain(c.ctx, size, size, 8, seed + 1)
  return finalize(c.canvas, r.canvas, b.canvas, repeat)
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

/** 壁炉红砖：砖块色差 + 灰缝 */
export function createBrickTextures(repeat: [number, number] = [2, 2]): PBRSet {
  const size = 512
  const rows = 10
  const cols = 4
  const bh = size / rows
  const bw = size / cols
  const rng = createRng(88)
  const c = makeCanvas(size, size)
  const r = makeCanvas(size, size)
  const b = makeCanvas(size, size)
  c.ctx.fillStyle = '#b9ab99'
  c.ctx.fillRect(0, 0, size, size)
  r.ctx.fillStyle = gray(0.95)
  r.ctx.fillRect(0, 0, size, size)
  b.ctx.fillStyle = gray(0.2)
  b.ctx.fillRect(0, 0, size, size)

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : bw / 2
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + offset
      const y = row * bh
      const hue = 14 + rng() * 10
      const light = 36 + rng() * 14
      c.ctx.fillStyle = `hsl(${hue}, ${34 + rng() * 14}%, ${light}%)`
      c.ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6)
      r.ctx.fillStyle = gray(0.72 + rng() * 0.18)
      r.ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6)
      b.ctx.fillStyle = gray(0.62 + rng() * 0.25)
      b.ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6)
    }
  }
  addGrain(c.ctx, size, size, 26, 31)
  addGrain(b.ctx, size, size, 40, 32)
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

/** 圆形厚织绒地毯：同心编织环 + 藏青宽带 + 香槟金菱形纹 + 暗红边 */
export function createRoundRugTextures(): PBRSet {
  const size = 512
  const c = makeCanvas(size, size)
  const r = makeCanvas(size, size)
  const b = makeCanvas(size, size)
  const cx = size / 2

  c.ctx.fillStyle = '#cfc3ad'
  c.ctx.fillRect(0, 0, size, size)
  r.ctx.fillStyle = gray(0.96)
  r.ctx.fillRect(0, 0, size, size)
  b.ctx.fillStyle = gray(0.5)
  b.ctx.fillRect(0, 0, size, size)

  const ring = (ctx: CanvasRenderingContext2D, radius: number, width: number, style: string) => {
    ctx.strokeStyle = style
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(cx, cx, radius, 0, Math.PI * 2)
    ctx.stroke()
  }

  ring(c.ctx, 248, 16, '#4f1b20')
  ring(c.ctx, 230, 4, '#b08d5a')
  ring(c.ctx, 168, 112, '#18233c')
  ring(c.ctx, 108, 4, '#b08d5a')
  ring(c.ctx, 60, 10, '#4f1b20')
  ring(c.ctx, 26, 4, '#b08d5a')

  // 藏青宽带上的香槟金菱形纹
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2
    const x = cx + Math.cos(a) * 168
    const y = cx + Math.sin(a) * 168
    c.ctx.save()
    c.ctx.translate(x, y)
    c.ctx.rotate(a + Math.PI / 2)
    c.ctx.fillStyle = i % 2 === 0 ? 'rgba(176, 141, 90, 0.9)' : 'rgba(207, 195, 173, 0.85)'
    c.ctx.beginPath()
    c.ctx.moveTo(0, -16)
    c.ctx.lineTo(11, 0)
    c.ctx.lineTo(0, 16)
    c.ctx.lineTo(-11, 0)
    c.ctx.closePath()
    c.ctx.fill()
    c.ctx.restore()
  }

  // 同心编织纹理（颜色与凹凸）
  for (let radius = 6; radius < 254; radius += 3) {
    ring(c.ctx, radius, 1, 'rgba(0, 0, 0, 0.07)')
    ring(b.ctx, radius, 1.4, 'rgba(255, 255, 255, 0.35)')
    ring(r.ctx, radius, 1, 'rgba(0, 0, 0, 0.06)')
  }
  ring(b.ctx, 248, 16, gray(0.75))
  ring(b.ctx, 168, 112, gray(0.62))

  addGrain(c.ctx, size, size, 12, 81)
  addGrain(b.ctx, size, size, 20, 82)
  return finalize(c.canvas, r.canvas, b.canvas, [1, 1])
}
