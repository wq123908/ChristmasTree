import * as THREE from 'three'
import { createRng, makeCanvas, toTexture, valueNoise } from '../../textures/canvasKit'

const srgb = { colorSpace: THREE.SRGBColorSpace }

/** 双屏是同一幅冬夜山湖。银河与水面的反光越过屏幕之间的空隙。 */
export function winterLake() {
  const { canvas, ctx } = makeCanvas(2048, 512)
  const random = createRng(12252019)
  const sky = ctx.createLinearGradient(0, 0, 0, 512)
  for (const [stop, color] of ['#060a24', '#162e67', '#315db1', '#bfa8ed', '#f3b8c7', '#478cc6', '#112348'].entries()) {
    sky.addColorStop(stop / 6, color)
  }
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 2048, 512)
  const violet = ctx.createLinearGradient(340, 0, 1770, 0)
  violet.addColorStop(0, '#08bcf02d')
  violet.addColorStop(1, '#ab1edc6e')
  ctx.fillStyle = violet
  ctx.fillRect(0, 0, 2048, 512)
  const light = (x: number, y: number, radius: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
    g.addColorStop(0, color)
    g.addColorStop(1, 'transparent')
    ctx.fillStyle = g
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  }
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 6300; i++) {
    const x = random() * 2048
    const y = 137 + 92 * Math.sin(x * 0.0039 - 1.65) + (random() + random() - 1) * 136
    if (i < 330) light(x, y, 12 + 61 * random(), i % 3 ? '#42a5d711' : '#cd628d10')
    const r = 0.3 + random() ** 8 * 1.7
    ctx.fillStyle = i % 3 ? '#d8caffe7' : '#fffaf19a'
    ctx.fillRect(x, i % 3 ? y : random() * 330, r, r)
  }
  for (const [x, y] of [[573, 124], [1475, 155]]) {
    light(x, y, 110, '#ffc6a676')
    light(x, y, 29, '#ffead5')
    ctx.fillStyle = '#ffebcc'
    ctx.fillRect(x - 1, y - 37, 2, 74)
    ctx.fillRect(x - 25, y - 1, 50, 2)
  }
  ctx.globalCompositeOperation = 'source-over'
  for (const [i, color] of ['#746393', '#443f73', '#26305a', '#0e1635'].entries()) {
    for (let x = 0; x < 2048; x += 2) {
      const peak = valueNoise(x / 92, i, 54) * 63 + valueNoise(x / 32, i, 23) * 18
      const y = 290 + 30 * i - peak - Math.cos(x / 171 + i) * 32
      ctx.fillStyle = color
      ctx.fillRect(x, y, 2, 392 - y)
      if (i === 0) {
        ctx.fillStyle = '#e9cee3af'
        ctx.fillRect(x, y, 2, peak * 0.2 * random())
      }
      if (i >= 2 && random() < 0.24) {
        const h = 13 + 59 * random()
        for (let j = 0; j < 8; j++) ctx.fillRect(x - j, y - h + h * j / 8, j * 2 + 1, h / 6)
      }
    }
  }
  // 倒映的山脊随水波水平错开
  for (let y = 0; y < 120; y++) {
    ctx.globalAlpha = 0.48
    ctx.drawImage(canvas, 0, 391 - y * 1.28, 2048, 1, (random() - 0.5) * 32, 392 + y, 2048, 1)
  }
  ctx.globalAlpha = 1
  for (let k = 0; k < 920; k++) {
    const x = k % 3 ? random() * 2048 : (k % 2 ? 573 : 1475) + (random() - 0.5) * 137
    ctx.fillStyle = k % 3 ? '#aac9ff5c' : '#ffe7bdbf'
    ctx.fillRect(x, 392 + random() * 120, random() * 28, 1)
  }
  return toTexture(canvas, srgb)
}

/** 零食袋、饮料罐和零食箱的共用标签图集。 */
export function snackPrint() {
  const { canvas, ctx } = makeCanvas(1536, 512)
  const labels = ['CRISP', 'COCOA', 'MILK', 'BERRY', 'LEMON', '12 · 25']
  for (const [i, color] of ['#eb7940', '#853e3b', '#4a90ae', '#b72d61', '#b0ac42', '#172039'].entries()) {
    const x = i * 256 + 128
    ctx.fillStyle = color
    ctx.fillRect(x - 128, 0, 256, 512)
    ctx.fillStyle = '#ffebc9'
    ctx.fillRect(x - 124, 35, 248, 6)
    ctx.fillRect(x - 124, 471, 248, 6)
    ctx.textAlign = 'center'
    ctx.font = 'bold italic 53px Georgia, serif'
    ctx.fillText(labels[i], x, 155, 225)
    ctx.font = 'bold 23px Georgia, serif'
    ctx.fillText(i === 5 ? 'PLAYER  1 + 2' : 'WINTER EDITION', x, 413, 217)
    for (let j = 0; j < 7; j++) {
      ctx.save()
      ctx.translate(x + Math.sin(j * 1.6) * 58, 266 + Math.cos(j * 1.6) * 57)
      ctx.rotate(j)
      ctx.fillStyle = ['#ffdb75', '#47272d', '#fbf3d2', '#f67893', '#fff816', '#f6d596'][i]
      ctx.strokeStyle = '#fff0c7'
      ctx.lineWidth = 3
      ctx.beginPath()
      if (i === 0 || i === 2) ctx.ellipse(0, 0, 29, 47, 0, 0, 2 * Math.PI)
      else if (i === 1 || i === 5) ctx.rect(-22, -22, 44, 44)
      else ctx.arc(0, 0, 32, 0, 2 * Math.PI)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }
  return toTexture(canvas, srgb)
}

export function acDisplay() {
  const { canvas, ctx } = makeCanvas(256, 96)
  ctx.textAlign = 'center'
  ctx.font = '73px monospace'
  ctx.fillStyle = '#f2fcff'
  ctx.fillText('25°', 111, 75)
  ctx.strokeStyle = '#bcf8ff'
  ctx.lineWidth = 5
  for (const r of [7, 18, 29]) {
    ctx.beginPath()
    ctx.arc(202, 61, r, -2.29, -0.85)
    ctx.stroke()
  }
  return toTexture(canvas, srgb)
}
