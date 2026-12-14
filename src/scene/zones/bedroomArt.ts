import * as THREE from 'three'
import { addGrain, createRng, makeCanvas, toTexture, valueNoise } from '../../textures/canvasKit'

let painting: THREE.CanvasTexture | undefined

/** 画室的赠画。画架和大图复用同一张画布，所有笔触只生成一次。 */
export function getStudioPainting() {
  if (painting) return painting
  const { canvas, ctx } = makeCanvas(1200, 1500)
  const rng = createRng(20191225)
  const wash = ctx.createLinearGradient(0, 0, 0, 1500)
  for (const [i, color] of ['#132440', '#334873', '#89789a', '#efad91', '#f5d7bb', '#b6bad4', '#587094'].entries()) {
    wash.addColorStop(i / 6, color)
  }
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, 1200, 1500)

  const dab = (x: number, y: number, w: number, h: number, color: string, tilt = 0) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, tilt, 0, Math.PI * 2)
    ctx.fill()
  }
  const glow = (x: number, y: number, r: number, color: string) => {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, color)
    grad.addColorStop(1, 'transparent')
    ctx.fillStyle = grad
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const stroke = (x: number, y: number, a: number, b: number, width: number, color: string) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(a, b)
    ctx.stroke()
  }

  // 沿对角线轻扫银道，在夜幕上留下两颗较亮的星。
  for (let i = 0; i < 4100; i++) {
    const x = rng() * 1200
    const y = 600 - x * 0.48 + 42 * Math.sin(x / 146) + (rng() + rng() - 1) * 210
    dab(x, y, 4 + 23 * rng(), 1 + rng() * 6, i % 2 ? '#fff0cd11' : '#cebfea18', -0.34)
  }
  for (let i = 0; i < 920; i++) {
    const x = rng() * 1200
    const y = rng() * 720
    const r = 0.8 + 1.8 * rng() ** 4
    dab(x, y, r, r, '#fff5d2ae')
  }
  for (const [x, y] of [[418, 338], [768, 232]]) {
    glow(x, y, 82, '#fff5b5d9')
    stroke(x, y - 40, x, y + 40, 3, '#fff5d4')
    stroke(x - 24, y, x + 24, y, 3, '#fff5d4')
    dab(x, y, 7, 7, '#ffffeb')
  }

  const pine = (x: number, y: number, height: number, color: string) => {
    stroke(x, y, x, y - height, height * 0.025, color)
    for (let i = 0; i < 32; i++) {
      const axis = 0.015 + rng() * 0.89
      const w = (0.11 + 0.11 * rng()) * axis * height
      const top = y - (1 - axis) * height
      const end = x + (i % 2 ? -1 : 1) * w
      stroke(x, top, end, top + w * 0.6, height * 0.045, color)
      if (i % 3) stroke(x, top - 2, end, top + w * 0.58, height * 0.01, '#c4d3e995')
    }
  }
  for (const [i, color] of ['#9b8297', '#6e7192', '#415575', '#203e5c'].entries()) {
    for (let x = 0; x < 1200; x += 2) {
      const y = 730 + 115 * i - 0.00036 * (x - 620) ** 2 + 116 * valueNoise(x / 215, 7, i) + rng() * 6
      ctx.fillStyle = color
      ctx.fillRect(x, y, 3, 1500 - y)
      if (i >= 2 && rng() < 0.2) pine(x, y + 18, 32 + rng() * 125, color)
    }
  }
  // 雪地上的灯光倒影。
  for (let x = 0; x < 1200; x += 2) {
    const top = 1094 + 30 * Math.cos(x * 0.006)
    stroke(x, top, x, 1500, 3, '#a7b4d2')
  }
  for (let i = 0; i < 2400; i++) {
    const y = rng() * 420
    const x = i % 3 ? rng() * 1200 : 635 + 122 * Math.sin(y * 0.016) + (rng() - 0.5) * (70 + y * 0.4)
    dab(x, 1090 + y, 5 + rng() * 43, 2 + 5 * rng(), i % 3 ? '#e1e5f150' : '#fff2c978', -0.07)
  }
  for (let i = 0; i < 72; i++) {
    dab(706 + i * 1.6 + 25 * Math.sin(i / 10), 843 - i * 3.2, i * 0.46 + 8, 15, '#fff9e621')
  }

  // 小屋用一组短笔触叠出木墙和覆雪的屋檐。
  ctx.fillStyle = '#563942'
  ctx.fillRect(445, 976, 345, 126)
  ctx.fillRect(692, 823, 31, 90)
  for (let i = 0; i < 12; i++) stroke(445, 986 + i * 10, 790, 986 + i * 10, 3, '#a16a5b')
  for (let i = 0; i < 142; i++) stroke(418 + i, 976 - i * 0.91, 816 - i * 0.84, 976 - i * 0.91, 3, '#2a3049')
  for (let i = 0; i < 138; i++) stroke(430 + i, 980 - i * 0.97, 708 - i, 980 - i * 0.97, 3, '#6f433e')
  stroke(570, 844, 692, 844, 21, '#e9e1dc')
  stroke(692, 844, 818, 973, 16, '#d1cfdf')
  stroke(413, 985, 570, 836, 26, '#fff5e8')
  stroke(570, 836, 723, 985, 26, '#fff5e8')
  for (const [x, y] of [[496, 1038], [640, 1038], [749, 1038], [568, 942]]) {
    glow(x, y, 119, '#ff9c30ef')
    ctx.fillStyle = '#ffe8a1'
    ctx.fillRect(x - 21, y - 26, 42, 52)
    stroke(x, y - 26, x, y + 26, 4, '#994d32')
    stroke(x - 21, y, x + 21, y, 4, '#994d32')
  }
  ctx.fillStyle = '#33253b'
  ctx.fillRect(544, 1009, 48, 93)
  dab(580, 1061, 4, 4, '#ffda93')
  for (const [x, y, height] of [[364, 1116, 360], [829, 1122, 228], [148, 1210, 730], [14, 1340, 820], [1124, 1220, 786], [974, 1142, 500]]) {
    pine(x, y, height, '#142e48')
  }
  for (let i = 0; i < 1020; i++) {
    const r = 0.8 + rng() ** 4 * 3
    dab(rng() * 1200, 560 + 940 * rng(), r, r, '#fffbedaf')
  }
  ctx.fillStyle = '#273650'
  ctx.font = 'italic 42px Georgia, serif'
  ctx.fillText('2019.12.25', 950, 1432)
  addGrain(ctx, 1200, 1500, 23, 1225)
  painting = toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
  return painting
}

/** 床头一组留白版画，近看才看见金色的细弧。 */
export function bedroomPrint(night: boolean) {
  const { canvas, ctx } = makeCanvas(512, 656)
  const colors = night
    ? ['#183241', '#b6a078', '#435265', '#855f4f', '#dbc7a4']
    : ['#ead8b9', '#994933', '#baa685', '#65594a', '#262f33']
  ctx.fillStyle = colors[0]
  ctx.fillRect(0, 0, 512, 656)
  ctx.fillStyle = colors[1]
  ctx.beginPath()
  ctx.arc(night ? 338 : 176, 226, 96, 0, 2 * Math.PI)
  ctx.fill()
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = colors[i + 2]
    ctx.beginPath()
    ctx.moveTo(0, 656)
    for (let x = 0; x <= 512; x += 2) {
      const y = 272 + 75 * i + 76 * Math.sin(x / 120 + i * 1.85 + (night ? 1.7 : 0))
      ctx.lineTo(x, y + 30 * valueNoise(x / 95, i, 77))
    }
    ctx.lineTo(512, 656)
    ctx.fill()
  }
  ctx.lineWidth = 2
  ctx.strokeStyle = '#e6b36e'
  ctx.beginPath()
  ctx.arc(night ? 416 : 80, 320, 223, 0, 2 * Math.PI)
  ctx.stroke()
  addGrain(ctx, 512, 656, 29)
  return toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
}

export function plaqueTexture() {
  const { canvas, ctx } = makeCanvas(640, 400)
  ctx.fillStyle = '#402b28'
  ctx.fillRect(0, 0, 640, 400)
  ctx.strokeStyle = '#c6935a'
  ctx.lineWidth = 3
  ctx.strokeRect(18, 18, 604, 364)
  ctx.beginPath()
  ctx.moveTo(268, 140)
  ctx.lineTo(320, 100)
  ctx.lineTo(372, 140)
  ctx.moveTo(281, 134)
  ctx.lineTo(281, 183)
  ctx.lineTo(359, 183)
  ctx.lineTo(359, 134)
  ctx.stroke()
  ctx.fillStyle = '#ffdfa4'
  ctx.textAlign = 'center'
  ctx.font = '64px Georgia, serif'
  ctx.fillText('2019.12.25', 320, 289)
  return toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
}
