import * as THREE from 'three'
import { makeCanvas, toTexture } from '../../textures/canvasKit'
import type { Gear } from './gamingGear'

const pitch = 0.0185
const columns = 18.5
const depth = 6.25

// 标准 87 键配列。数字仅表示留白，宽键使用键距为单位。
type Key = string | number | [string, number]
const rows: Key[][] = [
  ['Esc', 1, 'F1', 'F2', 'F3', 'F4', 0.5, 'F5', 'F6', 'F7', 'F8', 0.5, 'F9', 'F10', 'F11', 'F12', 0.5, 'Prt', 'Scr', 'Pau'],
  ['`', ...'1234567890-=', ['Back', 2], 0.5, 'Ins', 'Home', 'Pg↑'],
  [['Tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5], 0.5, 'Del', 'End', 'Pg↓'],
  [['Caps', 1.75], ..."ASDFGHJKL;'", ['Enter', 2.25]],
  [['Shift', 2.25], ...'ZXCVBNM,./', ['Shift', 2.75], 1.5, '↑'],
  [['Ctrl', 1.25], ['◆', 1.25], ['Alt', 1.25], ['Space', 6.25], ['Alt', 1.25], ['Fn', 1.25], ['☰', 1.25], ['Ctrl', 1.25], 0.5, '←', '↓', '→'],
]
const keys = rows.flatMap((row, index) => {
  let cursor = 0
  return row.flatMap((item) => {
    if (typeof item === 'number') {
      cursor += item
      return []
    }
    const [label, width] = typeof item === 'string' ? [item, 1] as const : item
    cursor += width
    return [{ label, width, x: cursor - width / 2, z: index + (index ? 0.75 : 0.5) }]
  })
})

// 两套键帽共用一张图集，空格键分别印着相识日和七周年。
let caps: THREE.MeshStandardMaterial | undefined
function keyFinish() {
  if (caps) return caps
  const { canvas, ctx } = makeCanvas(1024, 768)
  ctx.scale(canvas.width / columns, canvas.height / (2 * depth))
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const dark of [true, false]) {
    const base = dark ? '#354057' : '#f3ede6'
    const modifier = dark ? '#1a2132' : '#c5c3d9'
    const accent = dark ? '#6bbad3' : '#ab80d1'
    ctx.fillStyle = modifier
    ctx.fillRect(0, 0, columns, depth)
    for (const {x, z, label, width} of keys) {
      const special = ['Esc', 'Enter', 'W', 'A', 'S', 'D', '↑', '←', '↓', '→'].includes(label)
      ctx.fillStyle = special ? accent : label.length > 1 ? modifier : base
      ctx.fillRect(x - width / 2, z - 0.5, width, 1)
      ctx.fillStyle = dark !== special ? '#ecf5ff' : '#292538'
      ctx.save()
      ctx.translate(x, z)
      ctx.scale(1 / 64, 1 / 64)
      ctx.font = label.length > 1 ? '600 15px Arial' : '600 22px Arial'
      const text = label === 'Space' ? (dark ? '✦   2019.12.25   ✦' : '✦   2026.12.25   ✦') : label
      ctx.fillText(text, 0, 0, (width - 0.33) * 64)
      ctx.restore()
    }
    ctx.translate(0, depth)
  }
  const map = toTexture(canvas, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 })
  return caps = new THREE.MeshStandardMaterial({ map, roughness: 0.63 })
}

/** 底座和导光层已在工作站中绘制。每只键帽用三圈倒角、浅凹顶面和开放底部。 */
export function keyboard(s: Gear, d: number) {
  const xyz: number[] = [], uv: number[] = [], indices: number[] = []
  for (const { x, z, width } of keys) {
    const first = xyz.length / 3
    const height = 0.048 + 0.00038 * (z - 3.8) ** 2
    const vertex = (dx: number, dz: number, y: number) => {
      xyz.push((x + dx - columns / 2) * pitch, y, (z + dz - depth / 2) * pitch)
      uv.push((x + dx) / columns, 1 - (z + dz + (d < 0 ? 0 : depth)) / (2 * depth))
    }
    for (const [inset, y] of [[0.035, 0.0374], [0.1, height - 0.0013], [0.15, height]]) {
      const a = width / 2 - inset, b = 0.5 - inset
      const r = 0.065
      for (const [u, v] of [[-a+r,-b],[-a,-b+r],[-a,b-r],[-a+r,b],[a-r,b],[a,b-r],[a,-b+r],[a-r,-b]]) {
        vertex(u, v, y)
      }
    }
    vertex(0, 0, height - 0.00055)
    for (let j = 0; j < 8; j++) {
      const next = (j + 1) % 8
      for (const offset of [first, first + 8]) {
        const a = offset + j, b = offset + next
        indices.push(a, b, a + 8, b, b + 8, a + 8)
      }
      indices.push(first + 16 + j, first + 16 + next, first + 24)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  s.add(geo, keyFinish(), [-0.079, 0, 0.273])
  s.box(s.g.coal, [-0.079, 0.03695, 0.273], [0.342, 0.0009, 0.117])
  const led = d < 0 ? s.g.ice : s.g.iris
  for (let i = -1; i <= 1; ++i) {
    s.cylinder(led, [0.064 + i * 0.009, 0.0378, 0.285], 0.00155, 0.0008)
  }
}
