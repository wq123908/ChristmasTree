import * as THREE from 'three'
import { createRng, makeCanvas, toTexture, type TextureOptions } from './canvasKit'

const FONT_SERIF = '"Cormorant Garamond", "Noto Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif'
const FONT_HAND = '"Cormorant Garamond", "Noto Serif SC", "Kaiti SC", "STKaiti", "KaiTi", serif'

type Draw = (ctx: CanvasRenderingContext2D) => void

let fontsRequested = false
const redraws = new Set<() => void>()

/**
 * 画布文字依赖自托管字体：字体加载完成后把所有文字贴图重画一遍，
 * 避免首帧用回退字体画出的门牌、卡片与相片标签。
 */
function whenFontsReady(redraw: () => void) {
  redraws.add(redraw)
  if (fontsRequested || typeof document === 'undefined' || !document.fonts) return
  fontsRequested = true
  Promise.all([
    document.fonts.load('600 40px "Noto Serif SC"', '我们的小家 纪念日 欢迎回家 留给下一个纪念日 2026'),
    document.fonts.load('500 40px "Cormorant Garamond"', 'Anniversary 2026'),
  ])
    .catch(() => undefined)
    .then(() => {
      redraws.forEach((fn) => fn())
      redraws.clear()
    })
}

function canvasTexture(width: number, height: number, draw: Draw, options: TextureOptions = {}) {
  const { canvas, ctx } = makeCanvas(width, height)
  draw(ctx)
  const texture = toTexture(canvas, options)
  whenFontsReady(() => {
    ctx.clearRect(0, 0, width, height)
    draw(ctx)
    texture.needsUpdate = true
  })
  return texture
}

function drawNameplate(ctx: CanvasRenderingContext2D, w: number, h: number, text: string) {
  const grad = ctx.createLinearGradient(0, 0, 0, h)
  grad.addColorStop(0, '#4a2f1c')
  grad.addColorStop(1, '#33200f')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  const rng = createRng(3)
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(16, 8, 3, ${0.08 + rng() * 0.14})`
    ctx.lineWidth = 0.8 + rng() * 1.6
    const y = rng() * h
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(w * 0.3, y + (rng() - 0.5) * 8, w * 0.7, y + (rng() - 0.5) * 8, w, y)
    ctx.stroke()
  }

  ctx.strokeStyle = 'rgba(232, 213, 183, 0.85)'
  ctx.lineWidth = 2
  ctx.strokeRect(12, 12, w - 24, h - 24)

  ctx.fillStyle = '#e8d5b7'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur = 6
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let size = 46
  ctx.font = `500 ${size}px ${FONT_SERIF}`
  while (ctx.measureText(text).width > w - 60 && size > 20) {
    size -= 2
    ctx.font = `500 ${size}px ${FONT_SERIF}`
  }
  ctx.fillText(text, w / 2, h / 2 + 2)
  ctx.shadowBlur = 0
}

/** 门牌：深色木底 + 香槟金刻字 */
export function createNameplateTexture(text: string) {
  return canvasTexture(512, 160, (ctx) => drawNameplate(ctx, 512, 160, text), { colorSpace: THREE.SRGBColorSpace })
}

function drawPhoto(ctx: CanvasRenderingContext2D, w: number, h: number, index: number, label?: string) {
  const rng = createRng(900 + index * 37)
  const palettes = [
    ['#ff9e6d', '#ff6f91', '#5b4b8a'], // 海边日落
    ['#fdf1d6', '#f6c28b', '#c9735a'], // 午后咖啡
    ['#a8d8ff', '#6fa8dc', '#2c4a7c'], // 雪夜
    ['#ffe7a8', '#ffb86b', '#b3623b'], // 烛光
    ['#c9f0d2', '#7cc6a4', '#2f6b5b'], // 森林
    ['#f7d6ff', '#c59bff', '#5c4a9e'], // 星河
  ]
  const [top, mid, bottom] = palettes[index % palettes.length]
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, top)
  sky.addColorStop(0.55, mid)
  sky.addColorStop(1, bottom)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // 太阳 / 月亮
  const sunX = w * (0.3 + rng() * 0.4)
  const sunY = h * (0.28 + rng() * 0.16)
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150)
  glow.addColorStop(0, 'rgba(255, 250, 225, 0.95)')
  glow.addColorStop(0.25, 'rgba(255, 236, 190, 0.55)')
  glow.addColorStop(1, 'rgba(255, 236, 190, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // 远山剪影
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = `rgba(${30 + layer * 12}, ${24 + layer * 14}, ${48 + layer * 20}, ${0.35 + layer * 0.2})`
    ctx.beginPath()
    ctx.moveTo(0, h)
    let y = h * (0.62 + layer * 0.09)
    ctx.lineTo(0, y)
    for (let x = 0; x <= w; x += 24) {
      y += (rng() - 0.5) * 26
      y = Math.max(h * (0.55 + layer * 0.1), Math.min(h * (0.8 + layer * 0.06), y))
      ctx.lineTo(x, y)
    }
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fill()
  }

  // 星点
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + rng() * 0.6})`
    ctx.beginPath()
    ctx.arc(rng() * w, rng() * h * 0.5, 0.6 + rng() * 1.6, 0, Math.PI * 2)
    ctx.fill()
  }

  if (label) {
    ctx.fillStyle = 'rgba(20, 14, 24, 0.35)'
    ctx.fillRect(0, h - 76, w, 76)
    ctx.fillStyle = 'rgba(255, 244, 220, 0.95)'
    ctx.font = `500 28px ${FONT_SERIF}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, w / 2, h - 38)
  }
}

/**
 * 回忆照片占位插画（程序化生成，替换真实照片见 memories.ts 顶部说明）。
 * index 决定画面主题，方便区分不同相框。
 */
export function createPhotoTexture(index: number, label?: string) {
  return canvasTexture(512, 512, (ctx) => drawPhoto(ctx, 512, 512, index, label), { colorSpace: THREE.SRGBColorSpace })
}

/** 供 DOM 预览使用的占位插画 data URL（每次按当前字体重新绘制） */
export function createPhotoDataUrl(index: number) {
  const { canvas, ctx } = makeCanvas(512, 512)
  drawPhoto(ctx, 512, 512, index)
  return canvas.toDataURL('image/jpeg', 0.9)
}

function drawCard(ctx: CanvasRenderingContext2D, w: number, h: number, lines: string[], accent: string) {
  const rng = createRng(lines.join('').length + 17)
  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#fbf7ee')
  bg.addColorStop(1, '#f1e8d8')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 180; i++) {
    ctx.strokeStyle = `rgba(140, 115, 80, ${0.03 + rng() * 0.05})`
    ctx.lineWidth = 0.8
    const x = rng() * w
    const y = rng() * h
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + (rng() - 0.5) * 30, y + (rng() - 0.5) * 30)
    ctx.stroke()
  }
  ctx.strokeStyle = accent
  ctx.lineWidth = 2
  ctx.strokeRect(18, 18, w - 36, h - 36)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const lineHeight = Math.min(64, (h - 90) / lines.length)
  const fontSize = Math.round(lineHeight * 0.56)
  ctx.font = `500 ${fontSize}px ${FONT_HAND}`
  ctx.fillStyle = '#4a3526'
  lines.forEach((line, i) => {
    ctx.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lineHeight)
  })
}

/** 手写风卡片（玄关纸条、兑换券、碎碎念） */
export function createCardTexture(lines: string[], options: { width?: number; height?: number; accent?: string } = {}) {
  const w = options.width ?? 512
  const h = options.height ?? 512
  const accent = options.accent ?? 'rgba(176, 141, 90, 0.7)'
  return canvasTexture(w, h, (ctx) => drawCard(ctx, w, h, lines, accent), { colorSpace: THREE.SRGBColorSpace })
}

/** 黑胶唱片：同心纹路 + 暖色标签 */
export function createVinylTexture() {
  const size = 512
  return canvasTexture(
    size,
    size,
    (ctx) => {
      ctx.fillStyle = '#0c0b0d'
      ctx.fillRect(0, 0, size, size)
      const cx = size / 2
      const cy = size / 2
      for (let r = 250; r > 78; r -= 1.5) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.03 + (r % 9 === 0 ? 0.08 : 0)})`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      const label = ctx.createRadialGradient(cx, cy, 8, cx, cy, 78)
      label.addColorStop(0, '#e8d5b7')
      label.addColorStop(1, '#8f3b2c')
      ctx.fillStyle = label
      ctx.beginPath()
      ctx.arc(cx, cy, 78, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#1b1412'
      ctx.beginPath()
      ctx.arc(cx, cy, 7, 0, Math.PI * 2)
      ctx.fill()
    },
    { colorSpace: THREE.SRGBColorSpace },
  )
}
