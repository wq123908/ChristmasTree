import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { Keepsake } from '../Keepsake'
import { Gear, gamingEquipment, tile } from './gamingGear'
import { acDisplay, snackPrint } from './gamingSurfaces'
import { GamingDisplays } from './GamingDisplays'

const center = -6.56

function setup() {
  const s = new Gear()
  const { g, m } = s
  s.place([center, 0, 0])
  // 木饰面吸音墙、悬浮桌板、理线槽
  s.box(g.graphite, [0, 1.62, -1.31], [4.43, 3.08, 0.048])
  for (let i = -31; i <= 31; i++) {
    s.box(Math.abs(i) > 22 ? m.oak : g.graphite, [i * 0.07, 1.62, -1.272], [0.046, 3.08, 0.029])
  }
  s.box(m.oak, [0, 0.728, -0.819], [4.158, 0.074, 0.886], 0.031)
  s.box(g.coal, [0, 0.676, -0.821], [4.042, 0.035, 0.834], 0.014)
  s.box(m.led, [0, 0.679, -0.403], [3.97, 0.007, 0.01])
  s.box(g.graphite, [0, 0.589, -1.137], [3.815, 0.15, 0.155], 0.018)
  s.box(m.woodDark, [0, 0.738, -0.34], [0.647, 0.052, 0.28], 0.019)
  s.box(g.leather, [0, 0.007, 0.693], [4.02, 0.014, 2.21], 0.006)
  for (const d of [-1, 1]) {
    const tint = d < 0 ? g.blue : g.violet
    const led = d < 0 ? g.ice : g.iris
    s.box(m.woodDark, [d * 1.796, 0.347, -0.839], [0.415, 0.675, 0.732], 0.018)
    for (let i = 0; i < 3; i++) {
      s.box(g.graphite, [d * 1.796, 0.15 + 0.199 * i, -0.469], [0.406, 0.188, 0.028], 0.009)
      s.box(m.bronze, [d * 1.796, 0.216 + 0.199 * i, -0.443], [0.156, 0.007, 0.021])
    }
    s.panel(tint, [d * 0.99, 0.015, -0.153], 2.145, 1.375, [-Math.PI / 2, 0, 0])
    s.box(led, [d * 1.008, 0.575, -1.053], [2.012, 0.011, 0.015])
    s.box(led, [d * 2.16, 1.621, -1.242], [0.014, 3.076, 0.02])
    s.box(m.oak, [d * 1.263, 1.808, -1.127], [1.505, 0.058, 0.23], 0.011)
    s.box(g.snow, [d * 1.263, 1.775, -1.058], [1.431, 0.011, 0.012])
    // 多边形灯片配合两侧桌面的色调
    for (let k = 0; k < 5; k++) {
      const x = d * (0.804 + k * 0.233)
      const y = 2.258 + (k % 2 ? 0.135 : 0) + (k > 2 ? -0.27 : 0)
      s.add(new THREE.CylinderGeometry(0.145, 0.145, 0.027, 6), g.shell, [x, y, -1.24], [Math.PI / 2, 0, 0])
      s.add(new THREE.CylinderGeometry(0.129, 0.129, 0.028, 6), k === 2 ? g.snow : led, [x, y, -1.23], [Math.PI / 2, 0, 0])
      s.panel(tint, [x, y, -1.252], 0.73, 0.73)
    }
  }
  // 门旁的休息长凳，留出从门口进入两个座位的通道
  s.box(m.woodDark, [2.161, 0.189, 0.493], [0.414, 0.359, 1.647], 0.023)
  s.box(m.sand, [2.15, 0.438, 0.493], [0.48, 0.156, 1.714], 0.071)
  s.box(m.sand, [2.315, 0.749, 0.493], [0.122, 0.572, 1.712], 0.059, [0, 0, -0.111])
  for (const d of [-1, 1]) {
    s.box(d < 0 ? m.ink : m.sienna, [2.148, 0.696, 0.493 + d * 0.581], [0.19, 0.406, 0.429], 0.088, [0.237 * d, 0, -0.21])
    s.panel(d < 0 ? m.dawn : m.dusk, [2.401, 1.799, 0.493 + d * 0.357], 0.56, 0.721, [0, -Math.PI / 2, 0])
    s.box(m.bronze, [2.414, 1.799, 0.493 + d * 0.357], [0.024, 0.772, 0.613])
  }
  // 空调主体、回风口、横向出风格栅
  s.box(g.shell, [0, 2.69, -1.141], [1.096, 0.337, 0.221], 0.061)
  s.box(g.coal, [0, 2.59, -1.026], [0.973, 0.078, 0.021], 0.01)
  for (let i = -10; i <= 10; i++) s.box(g.graphite, [i * 0.045, 2.59, -1.013], [0.005, 0.065, 0.01])
  for (let k = 0; k < 7; k++) s.box(g.coal, [0, 2.858, -1.178 + k * 0.014], [0.895, 0.002, 0.008])
  s.box(g.steel, [0, 2.646, -1.029], [0.98, 0.004, 0.004])
  gamingEquipment(s)
  return { parts: s.merge(), lights: g }
}

function snacks() {
  const s = new Gear()
  const { m, g } = s
  const label = new THREE.MeshStandardMaterial({ map: snackPrint(), roughness: 0.49, side: THREE.DoubleSide })
  s.box(m.woodDark, [0, -0.144, 0], [0.542, 0.022, 0.36], 0.009)
  for (const d of [-1, 1]) {
    s.box(m.oak, [0, -0.079, d * 0.174], [0.542, 0.133, 0.016], 0.006)
    s.box(m.oak, [0.263 * d, -0.079, 0], [0.016, 0.133, 0.346], 0.006)
    s.box(m.bronze, [0, -0.011, d * 0.174], [0.539, 0.006, 0.015])
  }
  s.add(tile(new THREE.PlaneGeometry(0.138, 0.095), 5, 6), label, [0, -0.077, 0.183])
  // 封口比袋身窄，塑料袋随内外两侧的鼓起产生压痕
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      const bag = new ParametricGeometry((u, v, p) => {
        const swell = Math.sin(u * Math.PI) * Math.sin(v * Math.PI)
        const fold = 0.004 * Math.sin(u * 41 + v * 10) + 0.003 * Math.cos(v * 28 + u * 11)
        p.set((u - 0.5) * 0.153, 0.277 * v, side * 0.068 * swell + fold)
      }, 20, 17)
      s.add(tile(bag, i, 6), label, [(i - 1) * 0.147, -0.13, -0.049], [-0.196, 0, (1 - i) * 0.067])
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.093
    const y = i % 2 ? 0.046 : 0.022
    s.add(tile(new THREE.CylinderGeometry(0.037, 0.037, 0.13 + y, 24, 1, true), 3 + i % 2, 6),
      label, [x, -0.065 + y / 2, 0.083], [0, Math.PI, 0])
    s.cylinder(g.steel, [x, y + 0.004, 0.083], 0.037, 0.008, 0.032)
    s.ring(g.steel, [x, y + 0.008, 0.083], 0.031, 0.002, [Math.PI / 2, 0, 0])
    s.ring(g.graphite, [x, y + 0.01, 0.083], 0.009, 0.002, [Math.PI / 2, 0, 0])
  }
  return s.merge()
}

function Batch({ parts }: { parts: ReturnType<Gear['merge']> }) {
  return <>{parts.map(({ material, geometry }) =>
    <mesh key={material.uuid} geometry={geometry} material={material} castShadow={!material.transparent} receiveShadow={!material.transparent} />
  )}</>
}

export function GamingRoom() {
  const room = useMemo(setup, [])
  const basket = useMemo(snacks, [])
  const ac = useMemo(acDisplay, [])
  const acOn = useAmbienceStore((s) => s.acOn)
  const vent = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (vent.current) vent.current.rotation.x = THREE.MathUtils.damp(vent.current.rotation.x, acOn ? -1.064 : 0, 4, dt)
  })
  return (
    <>
      <Batch parts={room.parts} />
      <GamingDisplays lights={room.lights} />
      <Keepsake id="second" position={[center, 0.92, -0.48]} size={[0.562, 0.356, 0.392]}>
        <Batch parts={basket} />
      </Keepsake>
      <mesh position={[center + 0.363, 2.722, -1.026]} visible={acOn}>
        <planeGeometry args={[0.179, 0.067]} />
        <meshBasicMaterial map={ac} color={new THREE.Color(1.55, 2.1, 2.6)} transparent depthWrite={false} />
      </mesh>
      <group ref={vent} position={[center, 2.628, -1.001]}>
        <mesh position-y={-0.039}>
          <boxGeometry args={[0.977, 0.078, 0.012]} />
          <meshStandardMaterial color="#e2e1db" roughness={0.32} />
        </mesh>
      </group>
    </>
  )
}
