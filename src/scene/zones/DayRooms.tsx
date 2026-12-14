import { useMemo } from 'react'
import * as THREE from 'three'
import type { TourSpot } from '../../data/tourSpots'
import { Keepsake } from '../Keepsake'
import { RoomContents } from '../RoomContents'
import { Furniture, type Position } from './dayFurniture'

export const dayViews: TourSpot[] = [
  { id: 'kitchen', label: '厨房', position: [4.65, 1.58, 0.55], lookAt: [6.58, 1.22, -1.4] },
  { id: 'bath', label: '浴室', position: [4.62, 1.58, 2.76], lookAt: [7.08, 1.16, 2.16] },
  { id: 'garden', label: '空中花园', position: [-1.32, 1.58, -5.96], lookAt: [1.12, 1.15, -7.13] },
]

export const dayObstacles: [number, number, number, number][] = [
  [4.85, 8.98, -3.1, -2.41], [8.31, 8.98, -2.41, 0.96],
  [5.78, 7.52, -1.4, -0.42], [5.99, 7.34, -0.42, 0.19],
  [5.03, 6.53, 1.26, 1.9], [6.8, 7.22, 1.26, 1.94], [7.62, 8.85, 1.4, 3.27],
  [-3.96, -2.78, -7.41, -5.65], [-2.78, -1.87, -7.41, -6.81],
  [1.1, 1.7, -6.78, -6.18], [1.74, 3.45, -6.36, -5.55], [3.45, 3.99, -7.4, -5.63],
]

function taps(f: Furniture, [x, y, z]: Position, facingSide = false) {
  const p = (h: number, d: number): Position => facingSide ? [x - d, y + h, z] : [x, y + h, z + d]
  f.drum(f.m.bronze, p(0.018, 0), 0.038, 0.036)
  f.pipe(f.m.bronze, [p(0, 0), p(0.26, 0), p(0.34, 0.045), p(0.34, 0.168), p(0.26, 0.213)], 0.014)
  f.rod(f.m.bronze, p(0.12, 0), p(0.19, -0.05), 0.009)
}

function kitchen(f: Furniture) {
  const { m } = f
  // 以门边高柜收口，微蒸烤一体机与冰箱嵌在同一立面。
  f.block(m.woodDark, [6.9, 0.445, -2.78], [4.08, 0.84, 0.58])
  f.block(m.walnut, [5.5, 1.4, -2.773], [1.29, 2.71, 0.62], 0.012)
  for (const x of [5.182, 5.821]) {
    for (const [y, h] of [[0.434, 0.72], [1.395, 1.19], [2.379, 0.744]]) {
      f.block(m.walnut, [x, y, -2.436], [0.63, h, 0.042], 0.006)
    }
    f.block(m.bronze, [x - 0.266, 1.22, -2.395], [0.013, 0.74, 0.027], 0.005)
  }
  f.block(m.obsidian, [5.82, 1.346, -2.397], [0.617, 0.507, 0.044], 0.018)
  f.block(m.steel, [5.82, 1.477, -2.344], [0.56, 0.026, 0.045], 0.009)
  for (const x of [5.62, 6.02]) f.drum(m.steel, [x, 1.553, -2.363], 0.027, 0.046, 0.027, [Math.PI / 2, 0, 0])
  for (let i = 0; i < 5; i++) {
    const x = 6.425 + i * 0.558
    for (const y of [0.197, 0.456, 0.715]) f.block(m.walnut, [x, y, -2.462], [0.551, 0.246, 0.05], 0.006)
    f.block(m.enamel, [x, 2.212, -2.89], [0.551, 1.076, 0.38], 0.009)
  }
  f.block(m.limestone, [7.55, 0.88, -2.742], [2.8, 0.062, 0.67], 0.012)
  f.block(m.limestone, [7.55, 1.296, -3.067], [2.79, 0.786, 0.036])
  f.block(m.opal, [7.55, 1.663, -2.811], [2.76, 0.016, 0.029])
  f.wash(m.halo, [7.55, 1.56, -3.044], 2.88, 0.95, false)
  f.block(m.obsidian, [7.24, 0.922, -2.746], [0.84, 0.022, 0.493], 0.009)
  for (const x of [7.045, 7.435]) f.rim(m.steel, [x, 0.934, -2.746], 0.146, 0.002)
  f.drum(m.sage, [7.435, 1.022, -2.746], 0.124, 0.169, 0.119)
  f.oval(m.sage, [7.435, 1.107, -2.746], [0.133, 0.027, 0.133])
  f.drum(m.bronze, [7.435, 1.151, -2.746], 0.022, 0.036)
  f.block(m.bronze, [7.435, 1.065, -2.746], [0.368, 0.022, 0.039], 0.007)
  f.plant([6.428, 0.911, -2.82], 0.082, 0.395, m.terra)
  for (const [x, h] of [[7.98, 0.356], [8.205, 0.275]]) {
    f.block(m.woodLight, [x, 0.911 + h / 2, -2.97], [0.211, h, 0.044], 0.02, [-0.147, 0, 0])
    f.drum(m.woodLight, [x, 0.937 + h, -2.995], 0.026, 0.103)
  }
  // 窗下水槽
  f.block(m.walnut, [8.646, 0.432, -0.736], [0.616, 0.834, 3.346], 0.009)
  for (let i = 0; i < 5; i++) f.block(m.walnut, [8.326, 0.476, -2.07 + i * 0.667], [0.028, 0.737, 0.66], 0.007)
  f.block(m.limestone, [8.639, 0.879, -0.74], [0.66, 0.064, 3.351], 0.012)
  f.block(m.steel, [8.605, 0.913, -1.159], [0.481, 0.014, 0.831], 0.007)
  f.block(m.obsidian, [8.605, 0.917, -1.159], [0.443, 0.009, 0.798], 0.004)
  taps(f, [8.889, 0.912, -1.159], true)
  f.plant([8.634, 0.911, 0.483], 0.152, 0.66, m.sage)
  // 洞石瀑布边岛台，两副餐具与藤面高脚凳
  f.wash(m.shade, [6.65, 0.009, -0.883], 3.69, 2.55)
  f.block(m.walnut, [6.65, 0.467, -1.025], [1.68, 0.901, 0.68], 0.012)
  for (let i = 0; i < 40; i++) f.block(m.wood, [5.865 + i * 0.04, 0.467, -0.671], [0.026, 0.893, 0.03])
  f.block(m.limestone, [6.65, 0.924, -0.91], [1.74, 0.071, 0.98], 0.021)
  for (const x of [5.82, 7.48]) f.block(m.limestone, [x, 0.455, -0.91], [0.08, 0.897, 0.98], 0.015)
  for (const x of [6.225, 7.1]) {
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      f.rod(m.woodDark, [x + dx * 0.124, 0.625, -0.066 + dz * 0.124], [x + dx * 0.187, 0.008, -0.066 + dz * 0.187], 0.022, 0.014)
    }
    f.rim(m.bronze, [x, 0.258, -0.066], 0.226, 0.009)
    f.drum(m.walnut, [x, 0.621, -0.066], 0.21, 0.045)
    f.oval(m.knitCream, [x, 0.662, -0.066], [0.217, 0.058, 0.217])
    f.rim(m.bronze, [x, 0.659, -0.066], 0.216, 0.003)
    const plateX = x + 0.229
    f.drum(m.woodLight, [plateX, 0.963, -0.705], 0.16, 0.006)
    f.lathe(m.porcelain, [plateX, 0.966, -0.705], [[0, 0], [0.078, 0], [0.129, 0.024], [0.128, 0.03], [0.078, 0.01], [0, 0.01]])
    f.rim(m.bronze, [plateX, 0.994, -0.705], 0.126, 0.002)
    f.block(m.knitGreen, [plateX, 0.988, -0.705], [0.082, 0.013, 0.177], 0.005)
    f.block(m.bronze, [plateX, 0.997, -0.705], [0.084, 0.005, 0.021])
    f.drum(m.porcelain, [x, 1.011, -0.982], 0.05, 0.102, 0.039)
    f.drum(m.woodDark, [x, 1.063, -0.982], 0.044, 0.001)
    f.rim(m.porcelain, [x + 0.053, 1.014, -0.982], 0.029, 0.006, [0, 0, 0])
    f.rod(m.iron, [x, 3.4, -1], [x, 2.24, -1], 0.005)
    f.drum(m.bronze, [x, 2.276, -1], 0.044, 0.164)
    f.oval(m.opal, [x, 2.089, -1], [0.182, 0.139, 0.182])
  }
  f.plant([6.886, 0.96, -1.16], 0.064, 0.344, m.porcelain)
}

function cake(f: Furniture) {
  const { m } = f
  f.drum(m.bronze, [0, -0.094, 0], 0.168, 0.011)
  f.drum(m.biscuit, [0, -0.034, 0], 0.132, 0.114)
  f.drum(m.raspberry, [0, -0.027, 0], 0.133, 0.012)
  for (const y of [-0.068, -0.014, 0.022]) f.drum(m.porcelain, [0, y, 0], 0.134, 0.013)
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7
    const x = Math.cos(a) * 0.108, z = Math.sin(a) * 0.108
    f.oval(m.porcelain, [x, 0.037, z], [0.026, 0.017, 0.025])
    if (i % 2) f.oval(m.raspberry, [x, 0.058, z], [0.018, 0.023, 0.018])
    else f.sprig([x, 0.045, z], 0.042, a + 0.8, 0.4, 0.011)
  }
  f.drum(m.sage, [0, 0.081, 0], 0.008, 0.106)
  f.oval(m.wick, [0, 0.15, 0], [0.009, 0.02, 0.008], [0.14, 0, -0.21])
  f.wash(m.halo, [0, 0.152, 0], 0.24, 0.24, false)
}

function bathroom(f: Furniture) {
  const { m } = f
  for (let i = 0; i < 6; i++) {
    f.block(m.limestone, [4.558 + i * 0.805, 1.607, 1.275], [0.802, 3.202, 0.025])
  }
  // 背光圆镜与壁挂洗手台
  f.wash(m.halo, [5.543, 1.89, 1.295], 2.68, 2.82, false)
  for (const [radius, z, material] of [
    [0.546, 1.314, m.opal], [0.531, 1.343, m.bronze], [0.522, 1.363, m.mirror],
  ] as const) f.drum(material, [5.615, 1.868, z], radius, 0.028, radius, [Math.PI / 2, 0, 0])
  f.block(m.walnut, [5.778, 0.536, 1.584], [1.433, 0.474, 0.554], 0.015)
  f.block(m.limestone, [5.778, 0.823, 1.588], [1.486, 0.128, 0.599], 0.027)
  for (let i = 0; i < 34; i++) f.block(m.wood, [5.087 + 0.042 * i, 0.532, 1.866], [0.029, 0.445, 0.024])
  f.block(m.opal, [5.778, 0.292, 1.824], [1.382, 0.016, 0.02])
  f.wash(m.halo, [5.778, 0.01, 1.88], 2.946, 1.22)
  taps(f, [5.513, 0.889, 1.391])
  f.lathe(m.porcelain, [5.513, 0.889, 1.645], [
    [0, 0], [0.136, 0], [0.183, 0.018], [0.213, 0.078], [0.224, 0.122],
    [0.22, 0.128], [0.213, 0.122], [0.204, 0.078], [0.174, 0.031], [0.131, 0.013], [0, 0.013],
  ], [1.266, 1, 0.93])
  f.drum(m.bronze, [5.513, 0.904, 1.645], 0.028, 0.004)
  f.plant([6.303, 0.888, 1.518], 0.088, 0.407, m.sage)
  f.block(m.knitCream, [5.823, 0.019, 2.33], [1.488, 0.024, 0.584], 0.012)
  for (const x of [5.171, 5.211, 6.435, 6.475]) f.block(m.knitGreen, [x, 0.0315, 2.33], [0.013, 0.002, 0.583])
  // 壁挂马桶及双档冲水面板
  f.oval(m.porcelain, [7.014, 0.298, 1.603], [0.193, 0.169, 0.323])
  f.block(m.porcelain, [7.014, 0.334, 1.429], [0.354, 0.224, 0.269], 0.058)
  f.oval(m.enamel, [7.014, 0.463, 1.604], [0.196, 0.024, 0.327])
  f.oval(m.porcelain, [7.014, 0.488, 1.604], [0.199, 0.026, 0.332])
  f.block(m.steel, [7.014, 1.053, 1.302], [0.215, 0.135, 0.021], 0.007)
  for (const x of [6.966, 7.058]) f.drum(m.bronze, [x, 1.054, 1.319], x < 7 ? 0.043 : 0.033, 0.015, 0.042, [Math.PI / 2, 0, 0])
  // 旋制的薄壁独立浴缸，水面略低于内沿
  f.wash(m.shade, [8.24, 0.01, 2.348], 1.51, 2.17)
  f.lathe(m.porcelain, [8.242, 0.014, 2.348], [
    [0, 0], [0.344, 0], [0.399, 0.018], [0.432, 0.065], [0.498, 0.338],
    [0.546, 0.573], [0.543, 0.589], [0.533, 0.598], [0.514, 0.592], [0.506, 0.579],
    [0.472, 0.344], [0.403, 0.153], [0.376, 0.109], [0.309, 0.079], [0, 0.079],
  ], [1, 1, 1.664])
  f.oval(m.water, [8.242, 0.461, 2.348], [0.487, 0.003, 0.81])
  f.rod(m.bronze, [8.561, 0.01, 1.528], [8.561, 0.586, 1.528], 0.035)
  taps(f, [8.561, 0.586, 1.528], true)
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4
    f.oval(m.raspberry, [8.242 + Math.cos(angle) * 0.28, 0.466, 2.36 + Math.sin(angle) * 0.654], [0.026, 0.002, 0.013], [0, angle, 0])
  }
  f.block(m.woodLight, [8.238, 0.631, 2.842], [1.077, 0.035, 0.235], 0.014)
  for (const x of [8.514, 8.625]) {
    f.drum(m.enamel, [x, 0.717, 2.817], 0.044, 0.137)
    f.oval(m.wick, [x, 0.808, 2.817], [0.009, 0.023, 0.009])
  }
  f.rod(m.bronze, [6.135, 1.498, 3.364], [7.24, 1.498, 3.364], 0.014)
  for (const x of [6.148, 7.224]) f.rod(m.bronze, [x, 1.498, 3.36], [x, 1.498, 3.5], 0.018)
  for (const x of [6.443, 6.922]) {
    f.block(x < 6.6 ? m.knitCream : m.knitGreen, [x, 1.173, 3.366], [0.405, 0.721, 0.076], 0.037)
    f.block(m.knitMustard, [x, 0.888, 3.363], [0.405, 0.012, 0.08], 0.004)
  }
}

function perfume(f: Furniture) {
  const { m } = f
  f.drum(m.walnut, [0, -0.115, 0], 0.119, 0.017)
  f.lathe(m.amber, [0, -0.107, 0], [
    [0, 0], [0.046, 0], [0.058, 0.009], [0.058, 0.101],
    [0.053, 0.113], [0.022, 0.128], [0.022, 0.149], [0, 0.149],
  ])
  f.drum(m.paper, [0, -0.047, 0], 0.059, 0.067)
  f.rim(m.bronze, [0, -0.021, 0], 0.059, 0.001)
  f.drum(m.bronze, [0, 0.034, 0], 0.025, 0.029)
  for (let i = 0; i < 7; i++) {
    const a = i * 2.399
    const r = i < 3 ? 0.069 : 0.106
    f.rod(m.woodLight, [0, 0.042, 0], [r * Math.cos(a), 0.222 + 0.024 * Math.sin(i), r * Math.sin(a)], 0.002)
  }
}

function garden(f: Furniture) {
  const { m } = f
  // 无框玻璃与黄铜压顶，桌面不高于栏杆，留出远处城市的天际线。
  f.block(m.iron, [0, 0.047, -7.438], [8, 0.09, 0.079])
  f.block(m.bronze, [0, 1.144, -7.438], [8, 0.028, 0.043], 0.01)
  for (let i = 0; i < 5; i++) {
    f.block(m.glass, [i * 1.6 - 3.2, 0.6, -7.438], [1.587, 1.076, 0.014])
    if (i) f.block(m.steel, [i * 1.6 - 4, 0.579, -7.438], [0.014, 1.123, 0.022])
  }
  const wire: Position[] = []
  for (let i = 0; i <= 32; i++) {
    const x = i * 0.245 - 3.92, y = 2.827 - 0.329 * Math.abs(Math.sin(i * Math.PI / 16))
    wire.push([x, y, -7.22])
    if (i % 16 === 0) f.rod(m.iron, [x, 3.399, -7.22], [x, y, -7.22], 0.006)
    const h = 0.057 + (i % 2) * 0.089
    f.rod(m.iron, [x, y, -7.22], [x, y - h, -7.22], 0.004)
    f.drum(m.bronze, [x, y - h, -7.22], 0.014, 0.026)
    f.oval(m.wick, [x, y - h - 0.04, -7.22], [0.025, 0.036, 0.025])
    if (i > 0 && i < 32) f.wash(m.halo, [x, y - h - 0.04, -7.218], 0.274, 0.274, false)
  }
  f.pipe(m.iron, wire, 0.005)
  for (let i = 0; i < 24; i++) {
    const y = 0.13 + i * 0.114
    f.block(m.walnut, [-3.934, y, -6.56], [0.091, 0.08, 1.647])
  }
  f.plant([-3.427, 0.01, -6.003], 0.212, 1.732)
  f.plant([-3.369, 0.01, -6.878], 0.254, 2.326, m.terra)
  f.plant([-2.854, 0.01, -6.428], 0.162, 0.981, m.sage)
  f.plant([3.523, 0.01, -6.914], 0.204, 1.52, m.terra)
  f.plant([3.653, 0.01, -6.257], 0.145, 0.894)
  f.block(m.walnut, [-2.331, 0.214, -7.12], [0.899, 0.408, 0.451], 0.019)
  for (let i = 0; i < 4; i++) {
    f.plant([-2.651 + i * 0.221, 0.42, -7.124], 0.083, 0.364 + i % 2 * 0.092, m.terra)
  }
  for (let i = 0; i < 17; i++) {
    const x = -2.736 + f.rng() * 0.817, z = -7.249 + f.rng() * 0.295
    const y = 0.707 + f.rng() * 0.146
    f.rod(m.leaf, [x, 0.438, z], [x, y, z], 0.002)
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 0.4
      f.oval(i % 3 ? m.raspberry : m.porcelain, [x + 0.017 * Math.cos(a), y, z + 0.017 * Math.sin(a)], [0.016, 0.021, 0.016])
    }
  }
  // 面朝夜景的两人沙发与随手能碰到的边几
  f.wash(m.shade, [2.609, 0.009, -6.043], 2.75, 0.98)
  for (const x of [1.839, 3.368]) {
    for (const z of [-6.254, -5.713]) f.rod(m.walnut, [x, 0.342, z], [x, 0.008, z], 0.031, 0.023)
    f.block(m.walnut, [x, 0.508, -5.963], [0.064, 0.32, 0.704], 0.032)
  }
  f.block(m.walnut, [2.604, 0.292, -5.982], [1.621, 0.094, 0.703], 0.023)
  f.block(m.walnut, [2.604, 0.623, -5.651], [1.591, 0.678, 0.092], 0.035, [0.13, 0, 0])
  for (const x of [2.236, 2.974]) {
    f.block(m.knitCream, [x, 0.408, -5.973], [0.724, 0.157, 0.716], 0.072)
    f.block(m.knitCream, [x, 0.706, -5.801], [0.731, 0.514, 0.174], 0.075, [0.197, 0, 0])
    f.block(x < 2.5 ? m.knitGreen : m.knitRed, [x, 0.667, -5.991], [0.391, 0.397, 0.154], 0.076, [0.26, x < 2.5 ? 0.22 : -0.22, -0.12])
  }
  f.wash(m.shade, [1.4, 0.009, -6.48], 0.87, 0.87)
  f.drum(m.bronze, [1.4, 0.243, -6.48], 0.064, 0.462, 0.178)
  f.drum(m.limestone, [1.4, 0.487, -6.48], 0.301, 0.04)
  f.rim(m.bronze, [1.4, 0.493, -6.48], 0.299, 0.005)
}

function lantern(f: Furniture) {
  const { m } = f
  f.drum(m.walnut, [0, -0.172, 0], 0.118, 0.032, 0.121)
  f.drum(m.bronze, [0, -0.15, 0], 0.097, 0.017)
  f.drum(m.bronze, [0, -0.099, 0], 0.012, 0.09)
  const face = -2.035
  const star = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, r = i % 2 ? 0.069 : 0.134
    if (i === 0) star.moveTo(0, r)
    else star.lineTo(Math.sin(a) * r, Math.cos(a) * r)
  }
  star.closePath()
  const outline = new THREE.ExtrudeGeometry(star, { depth: 0.04, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 3 })
  outline.translate(0, 0, -0.02)
  f.put(m.bronze, outline.clone(), [0, 0, 0], [0, face, 0])
  f.put(m.wick, outline, [0, 0, 0], [0, face, 0], [0.889, 0.889, 1.12])
  f.rim(m.bronze, [0, 0, 0], 0.155, 0.006, [0, face, 0])
  f.put(m.halo, new THREE.PlaneGeometry(0.64, 0.64), [0, 0, 0], [0, face, 0])
  f.wash(m.halo, [0, -0.183, 0], 0.62, 0.62)
}

function SetPieces({ make }: { make: (set: Furniture) => void }) {
  const parts = useMemo(() => {
    const f = new Furniture()
    make(f)
    return f.bake()
  }, [make])
  return <>{parts.map(({ material, geometry }) => (
    <mesh key={material.uuid} geometry={geometry} material={material} receiveShadow={!material.transparent} />
  ))}</>
}

export function DayRooms() {
  return (
    <>
      <RoomContents zone="kitchen">
        <SetPieces make={kitchen} />
        <Keepsake id="kitchen" position={[6.12, 1.06, -0.68]} size={[0.381, 0.372, 0.381]}>
          <SetPieces make={cake} />
        </Keepsake>
      </RoomContents>
      <RoomContents zone="bath">
        <SetPieces make={bathroom} />
        <Keepsake id="bath" position={[5.96, 1.01, 1.66]} size={[0.269, 0.454, 0.261]}>
          <SetPieces make={perfume} />
        </Keepsake>
      </RoomContents>
      <RoomContents zone="garden">
        <SetPieces make={garden} />
        <Keepsake id="garden" position={[1.4, 0.695, -6.48]} size={[0.372, 0.39, 0.372]}>
          <SetPieces make={lantern} />
        </Keepsake>
      </RoomContents>
    </>
  )
}
