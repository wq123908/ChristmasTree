import { useMemo } from 'react'
import * as THREE from 'three'
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import type { TourSpot } from '../../data/tourSpots'
import { GamingRoom } from './GamingRoom'
import { Keepsake } from '../Keepsake'
import { RoomContents } from '../RoomContents'
import { Souvenir } from '../voyages/Souvenir'
import { BedroomSet, makeBed } from './bedroomSet'
import { masterBed, bedsideClock } from './masterLinen'
import { getStudioPainting, plaqueTexture } from './bedroomArt'

export { getStudioPainting }

export const bedroomViews: TourSpot[] = [
  { id: 'master', label: '主卧', position: [-4.86, 1.58, -2.52], lookAt: [-6.56, 0.88, -6.5] },
  { id: 'second', label: '双人电竞房', position: [-6.56, 1.65, 2.89], lookAt: [-6.56, 1.34, -0.8] },
  { id: 'studio', label: '客卧 · 画室', position: [4.79, 1.58, -3.66], lookAt: [6.99, 1.23, -6.46] },
]

export const bedroomObstacles: [number, number, number, number][] = [
  [-7.65, -5.49, -7.5, -5.1], [-8.41, -7.7, -7.5, -6.57], [-5.44, -4.72, -7.5, -6.57],
  [-7.35, -5.79, -4.75, -4.25], [-8.95, -5.32, -2.18, -1.4],
  [-8.64, -4.48, -1.34, -0.376], [-6.89, -6.23, -0.376, -0.199], // 双机桌与零食台
  [-8.44, -7.6, 0.025, 0.86], [-5.52, -4.68, 0.025, 0.86], [-4.66, -4.12, -0.39, 1.35],
  [4.94, 6.41, -7.5, -5.09], [6.48, 6.96, -7.5, -6.65],
  [7.05, 8.14, -7.13, -6.0], [8.24, 9, -5.92, -4.16], [7.42, 7.92, -5.42, -4.92],
]

function drapes(s: BedroomSet, side: number, from: number, to: number) {
  const { m } = s
  const x = side * 8.8
  s.box(m.oak, [x, 3.16, (from + to) / 2], [0.27, 0.115, to - from + 0.62])
  for (const dir of [-1, 1]) {
    const edge = dir === 1 ? from - 0.21 : to + 0.21
    for (const front of [true, false]) {
      // 内层丝绒和外层亚麻错开半个褶距，脚边稍微散开。
      s.add(new ParametricGeometry((u, v, p) => {
        const phase = (u * 10 + 0.09 * Math.cos(5 * v + u * 3)) * Math.PI
        const fold = Math.sin(phase) + 0.18 * Math.cos(2 * phase)
        const hem = (1 - v) ** 3
        return p.set(
          side * (front ? -0.044 : 0.055) + 0.04 * fold * (1 + 0.22 * hem),
          0.036 + 3.08 * v + hem * (0.013 * Math.cos(phase) + 0.009 * Math.sin(8 * u)),
          dir * u * ((front ? 0.41 : 0.63) + 0.094 * hem),
        )
      }, 72, 14), front ? m.sand : m.linen, [x, 0, edge])
    }
  }
}

function headboard(s: BedroomSet, x: number, z: number, width: number, tone: THREE.Material) {
  const { m } = s
  const w = width + 0.45
  const count = Math.ceil(w / 0.33)
  for (let i = 0; i < count; i++) {
    s.box(tone, [x + w * ((i + 0.5) / count - 0.5), 0.74, z - 0.072], [w / count - 0.003, 1.1, 0.145], 0.044)
  }
  s.box(m.bronze, [x, 1.296, z - 0.115], [w, 0.018, 0.045], 0.008)
  s.box(m.led, [x, 1.293, z - 0.15], [w, 0.012, 0.01])
  for (const d of [-1, 1]) {
    const px = x + d * (w / 2 + 0.295)
    s.box(m.woodDark, [px, 1.64, z - 0.19], [0.587, 3.12, 0.041])
    for (let i = -6; i <= 6; i++) {
      s.box(m.oak, [px + i * 0.045, 1.64, z - 0.16], [0.031, 3.12, 0.022])
    }
  }
}

function print(s: BedroomSet, x: number, y: number, z: number, w: number, dark: boolean) {
  const { m } = s
  const h = 1.265 * w
  s.box(m.bronze, [x, y, z], [w, h, 0.048], 0.008)
  s.box(m.paper, [x, y, z + 0.024], [w - 0.026, h - 0.026, 0.005])
  s.panel(dark ? m.dusk : m.dawn, [x, y, z + 0.029], w - 0.104, h - 0.126)
}

type PendantPair = Pick<BedroomSet['m'], 'opal' | 'soft'>
let masterPair: PendantPair | undefined

/** 两盏床头灯同步调光，客卧和电竞房沿用各自的材质。 */
export function masterPendants(): PendantPair {
  if (!masterPair) {
    const { opal, soft } = new BedroomSet().m
    masterPair = { opal: opal.clone(), soft: soft.clone() }
    masterPair.opal.roughness = 0.31
  }
  return masterPair
}

function pendant(s: BedroomSet, x: number, z: number, y: number, pair: PendantPair = s.m) {
  const { m } = s
  s.cylinder(m.bronze, [x, 3.383, z], 0.065, 0.034)
  s.cylinder(m.woodDark, [x, (3.38 + y) / 2, z], 0.005, 3.38 - y)
  s.cylinder(m.bronze, [x, y + 0.12, z], 0.028, 0.19)
  if (pair === s.m) {
    s.ellipse(pair.opal, [x, y, z], [0.127, 0.154, 0.127])
  } else {
    // 磨砂玻璃的纵向瓜棱在柔和高光中可见，两端归入黄铜灯座。
    const shade = new THREE.SphereGeometry(1, 96, 24)
    const { position, uv } = shade.attributes
    for (let i = 0; i < position.count; i++) {
      const r = 0.125 + 0.002 * Math.cos(uv.getX(i) * 48 * Math.PI)
      position.setXYZ(i, position.getX(i) * r, position.getY(i) * 0.154, position.getZ(i) * r)
    }
    shade.computeVertexNormals()
    // 球体两极存在共点的 UV 接缝，指定垂直法线，避免金属灯座附近出现黑点。
    for (let i = 0; i < position.count; i++) {
      const v = uv.getY(i)
      if (v === 0 || v === 1) shade.attributes.normal.setXYZ(i, 0, v * 2 - 1, 0)
    }
    s.add(shade, pair.opal, [x, y, z])
    for (const side of [-1, 1]) {
      s.cylinder(m.bronze, [x,y + side * 0.149,z], 0.043, 0.014)
    }
    s.cylinder(m.bronze, [x,y - 0.165,z], 0.014, 0.023)
    s.panel(pair.soft, [x, y, z - 0.348], 1.27, 1.72)
  }
  s.panel(pair.soft, [x, y, z + 0.138], 0.83, 0.96)
  s.add(new THREE.TorusGeometry(0.217, 0.007, 8, 36), m.bronze, [x, y, z], [0, -0.34, 0])
}

function sideTable(s: BedroomSet, x: number, z: number, width: number) {
  const { m } = s
  s.shadow(x, z, width * 1.9, 1.12)
  s.box(m.woodDark, [x, 0.115, z], [width - 0.108, 0.19, 0.427], 0.01)
  s.box(m.oak, [x, 0.37, z], [width, 0.42, 0.516], 0.022)
  for (const y of [0.272, 0.47]) {
    s.box(m.wood, [x, y, z + 0.263], [width - 0.027, 0.188, 0.022], 0.008)
    s.box(m.bronze, [x, y + 0.047, z + 0.285], [width * 0.29, 0.012, 0.025], 0.005)
  }
  s.box(m.marble, [x, 0.602, z], [width + 0.008, 0.044, 0.534], 0.016)
}

function wardrobe(s: BedroomSet, x: number, z: number, panels: number) {
  const { m } = s
  const unit = 0.575
  const w = (panels + 1) * unit
  s.box(m.woodDark, [x + w / 2, 1.59, z - 0.266], [w, 3.18, 0.52])
  for (let i = 0; i < panels; i++) {
    const center = x + (i + 0.5) * unit
    s.box(i < 2 ? m.oak : m.marble, [center, 1.62, z - 0.549], [unit - 0.008, 3.06, 0.045], 0.005)
    s.box(m.bronze, [center + (i % 2 ? -0.254 : 0.254), 1.15, z - 0.59], [0.016, 0.72, 0.031], 0.005)
  }
  const cx = x + (panels + 0.5) * unit
  for (let i = 0; i < 6; i++) {
    const y = 0.26 + i * 0.52
    s.box(m.wood, [cx, y, z - 0.61], [unit, 0.027, 0.17])
    s.box(m.led, [cx, y - 0.015, z - 0.676], [0.49, 0.007, 0.011])
    if (i % 2 === 0) {
      s.ellipse(m.ceramic, [cx, y + 0.135, z - 0.61], [0.107, 0.13, 0.076])
      s.cylinder(m.ceramic, [cx, y + 0.267, z - 0.61], 0.036, 0.113, 0.042)
    } else {
      for (let j = 0; j < 5; j++) {
        const h = 0.215 + 0.052 * Math.cos(j * 5)
        s.box([m.ink, m.sienna, m.paper][j % 3], [cx - 0.18 + j * 0.043, y + 0.014 + h / 2, z - 0.61], [0.039, h, 0.152])
      }
    }
  }
}

function masterRoom(s: BedroomSet) {
  const { m } = s
  drapes(s, -1, -6.6, -2.45)
  const x = -6.57
  headboard(s, x, -7.26, 2, m.sand)
  masterBed(s, x, -7.26)
  for (const d of [-1, 1]) {
    const px = x + d * 1.49
    sideTable(s, px, -6.942, 0.645)
    pendant(s, px, -6.94, 1.72, masterPendants())
    print(s, x + d * 0.414, 2.116, -7.45, 0.73, d === 1)
  }
  bedsideClock(s, x - 1.49, -6.94)
  s.box(m.bronze, [-5.08, 0.642, -6.96], [0.323, 0.036, 0.15], 0.011)
  s.cylinder(m.bronze, [-5.08, 0.728, -6.91], 0.013, 0.15)
  wardrobe(s, -8.89, -1.476, 5)
}

function stool(s: BedroomSet, x: number, z: number, color: THREE.Material) {
  const { m } = s
  s.shadow(x, z, 1.02, 1.02)
  s.cylinder(m.oak, [x, 0.201, z], 0.219, 0.386, 0.165)
  s.cylinder(m.bronze, [x, 0.385, z], 0.186, 0.032)
  s.ellipse(color, [x, 0.435, z], [0.256, 0.074, 0.256])
}

function desk(s: BedroomSet, x: number, z: number, length: number) {
  const { m } = s
  s.box(m.oak, [x, 0.734, z], [0.468, 0.058, length], 0.022)
  for (const side of [-1, 1]) {
    const pz = z + side * (length / 2 - 0.141)
    s.box(m.woodDark, [x, 0.353, pz], [0.401, 0.706, 0.043], 0.012)
    s.box(m.bronze, [x, 0.035, pz], [0.409, 0.051, 0.047], 0.006)
  }
  s.box(m.wood, [x, 0.654, z], [0.446, 0.104, length - 0.358], 0.01)
}

function gamingCurtains(s: BedroomSet) {
  drapes(s, -1, -0.4, 2.4)
}

function studioRoom(s: BedroomSet) {
  const { m } = s
  drapes(s, 1, -6.9, -3.95)
  headboard(s, 5.68, -7.26, 1.34, m.sand)
  makeBed(s, 5.68, -7.26, 1.34, m.sienna)
  print(s, 5.68, 2.075, -7.45, 0.789, true)
  sideTable(s, 6.72, -6.962, 0.46)
  pendant(s, 6.72, -6.96, 1.34)
  desk(s, 8.464, -5.025, 1.725)
  stool(s, 7.67, -5.17, m.sienna)
  s.ellipse(m.woodLight, [8.49, 0.778, -4.79], [0.174, 0.014, 0.238], [0, 0.293, 0])
  const paints = [m.sienna, m.olive, m.ink, m.bronze, m.linen]
  paints.forEach((color, i) => s.ellipse(color, [8.49 + Math.cos(1.25 * i) * 0.104, 0.793, -4.79 + Math.sin(1.25 * i) * 0.16], [0.036, 0.009, 0.024]))
  s.cylinder(m.ceramic, [8.535, 0.851, -5.55], 0.073, 0.176, 0.079)
  s.cylinder(m.woodDark, [8.535, 0.939, -5.55], 0.07, 0.002)
  for (let i = 0; i < 7; i++) {
    const r = (i - 3) * 0.12
    const z = -5.55 + Math.cos(i) * 0.042
    s.cylinder(m.wood, [8.535 + r * 0.152, 0.982, z], 0.006, 0.303, 0.01, [0, 0, -r])
    s.cylinder(paints[i % 5], [8.535 + r * 0.316, 1.143, z], 0.014, 0.049, 0.006, [0, 0, -r])
  }
  // 画架的局部横轴与画面一致，前腿向外张开，背撑向墙倾斜。
  const yaw = -0.39
  const point = (x: number, y: number, z: number): [number, number, number] =>
    [7.6 + Math.cos(yaw) * x + Math.sin(yaw) * z, y, -6.36 - Math.sin(yaw) * x + Math.cos(yaw) * z]
  for (const d of [-1, 1]) {
    s.box(m.oak, point(d * 0.219, 0.946, -0.059), [0.058, 1.92, 0.067], 0.006, [0, yaw, 0.199 * d])
  }
  s.box(m.oak, point(0, 0.846, -0.39), [0.065, 1.769, 0.059], 0.008, [0.33, yaw, 0])
  s.box(m.oak, point(0, 1.56, -0.103), [0.069, 1.046, 0.066], 0.007, [0, yaw, 0])
  s.box(m.wood, point(0, 0.719, -0.01), [1.046, 0.048, 0.153], 0.007, [0, yaw, 0])
  s.box(m.bronze, point(0, 1.888, -0.03), [0.156, 0.066, 0.14], 0.005, [0, yaw, 0])
  s.shadow(7.6, -6.55, 1.65, 1.51)
}

function Furnish({ build }: { build: (s: BedroomSet) => void }) {
  const parts = useMemo(() => {
    const s = new BedroomSet()
    build(s)
    return s.merge()
  }, [build])
  return <>{parts.map(({ material, geometry }) => (
    <mesh key={material.uuid} geometry={geometry} material={material} receiveShadow={!material.transparent} castShadow={!material.transparent} />
  ))}</>
}

export function Bedrooms() {
  const plaque = useMemo(plaqueTexture, [])
  const painting = getStudioPainting()
  return (
    <>
      <RoomContents zone="master">
        <Furnish build={masterRoom} />
        <Keepsake id="master" position={[-5.08, 0.9, -6.91]} size={[0.58, 0.42, 0.23]}>
          <group rotation-x={-0.12}>
            <mesh castShadow>
              <boxGeometry args={[0.438, 0.282, 0.04]} />
              <meshStandardMaterial color="#d6a261" metalness={0.67} roughness={0.33} />
            </mesh>
            <mesh position-z={0.021}>
              <planeGeometry args={[0.414, 0.259]} />
              <meshStandardMaterial map={plaque} emissiveMap={plaque} emissive="#ffe4b4" emissiveIntensity={0.45} />
            </mesh>
          </group>
        </Keepsake>
      </RoomContents>
      <RoomContents zone="second">
        <Furnish build={gamingCurtains} />
        <GamingRoom />
      </RoomContents>
      <RoomContents zone="studio">
        <Furnish build={studioRoom} />
        <Keepsake id="studio" position={[7.6, 1.3, -6.36]} size={[0.93, 1.114, 0.378]}>
          <group rotation-y={-0.39}>
            <mesh castShadow>
              <boxGeometry args={[0.89, 1.1125, 0.042]} />
              <meshStandardMaterial color="#eadcbf" />
            </mesh>
            <mesh position-z={0.022}>
              <planeGeometry args={[0.89, 1.1125]} />
              <meshStandardMaterial map={painting} emissiveMap={painting} emissive="#ffffff" emissiveIntensity={0.49} roughness={0.87} />
            </mesh>
            <group position={[.326,-.398,.045]} rotation-z={-.26} scale={.154}>
              <Souvenir kind="meadow" />
            </group>
          </group>
        </Keepsake>
      </RoomContents>
    </>
  )
}
