import { useMemo } from 'react'
import { coupleConfig } from '../data/coupleConfig'
import { createNameplateTexture } from '../textures/graphics'
import { DOOR, PORCH } from './layout'
import { Furniture, type Position } from './zones/dayFurniture'

const z0 = PORCH.from, z1 = PORCH.to, h = PORCH.height
const plateX = 0.91, plateY = 1.568

/** 两盏竖向玻璃壁灯只用发光材质，保留门廊的单个暖光源。 */
function sconce(f: Furniture, x: number) {
  const { m } = f
  f.wash(m.halo, [x, 1.628, z0 + 0.086], 0.667, 1.576, false)
  f.wash(m.halo, [x, 1.631, z0 + 0.087], 0.363, 1.157, false)
  f.block(m.woodDark, [x, 1.624, z0 + 0.102], [0.094, 0.527, 0.034], 0.013)
  f.block(m.bronze, [x, 1.624, z0 + 0.124], [0.077, 0.513, 0.024], 0.011)
  f.drum(m.opal, [x, 1.624, z0 + 0.178], 0.029, 0.587)
  for (const y of [1.323, 1.925]) {
    f.drum(m.bronze, [x, y, z0 + 0.178], 0.041, 0.029)
    f.block(m.bronze, [x, y, z0 + 0.144], [0.054, 0.021, 0.093], 0.006)
  }
  for (const dir of [-1, 1]) {
    f.rod(m.bronze, [x + dir * 0.034, 1.326, z0 + 0.193], [x + dir * 0.034, 1.927, z0 + 0.193], 0.003)
  }
  f.wash(m.halo, [x, 1.624, z0 + 0.215], 0.205, 1.02, false)
}

function winterVase(f: Furniture) {
  const { m, rng } = f
  const x = -1.116, z = z0 + 0.397
  f.wash(m.shade, [x, 0.008, z], 0.87, 0.787)
  f.lathe(m.sage, [x, 0, z], [
    [0, 0], [0.119, 0], [0.147, 0.053], [0.169, 0.227],
    [0.174, 0.373], [0.153, 0.448], [0.094, 0.522],
    [0.061, 0.543], [0.058, 0.615], [0.051, 0.615], [0.051, 0.45],
  ])
  f.rim(m.bronze, [x, 0.611, z], 0.058, 0.003)
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39
    const length = 0.269 + 0.473 * rng()
    const w = 0.164 + 0.119 * rng()
    const p = (t: number): Position => [
      x + Math.cos(a) * w * t + 0.038 * Math.sin(t * 3.3),
      0.602 + t * length,
      z + Math.sin(a) * w * t,
    ]
    f.pipe(m.woodDark, [p(-0.067), p(0.21), p(0.73), p(1)], 0.0031)
    for (let j = 0; j < 8; j++) {
      const t = 0.18 + 0.102 * j
      if (i % 3) f.sprig(p(t), 0.048 + rng() * 0.047, a + j * 2.54, 0.57, 0.018 + rng() * 0.011, j % 3 === 0)
      else {
        const [bx, by, bz] = p(t)
        const end: Position = [bx + 0.047 * Math.cos(j * 2.3), by + 0.06, bz + 0.04 * Math.sin(j * 2.3)]
        f.rod(m.woodDark, p(t), end, 0.0015)
        f.oval(m.raspberry, end, [0.012, 0.013, 0.012])
      }
    }
  }
}

function buildPorch() {
  const f = new Furniture()
  const { m } = f
  const wallX = PORCH.halfX
  const depth = z1 - z0, midZ = (z0 + z1) / 2
  const stone = m.limestone.clone()
  stone.color.set('#b7a48e')
  const mat = m.knitRed.clone()
  mat.color.set('#793730')
  f.block(m.stone, [0, -0.058, midZ], [2 * wallX, 0.1, depth])
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      f.block(stone, [-wallX + (i + 0.5) * wallX / 2, -0.005, z0 + (j + 0.5) * depth / 4],
        [wallX / 2 - 0.002, 0.01, depth / 4 - 0.002])
    }
  }
  for (const sign of [-1, 1]) {
    f.block(m.porchWall, [sign * (wallX + 0.06), h / 2, midZ], [0.12, h, depth])
    f.block(m.porchWall, [sign * 1.128, h / 2, z0 + 0.008], [1.142, h, 0.017])
    f.block(stone, [sign * 0.916, h / 2, z0 + 0.024], [0.669, h, 0.029])
    for (let i = 0; i < 12; i++) {
      f.block(m.walnut, [sign * (1.279 + i * 0.036), h / 2, z0 + 0.041], [0.025, h, 0.045], 0.003)
    }
    f.block(m.bronze, [1.257 * sign, h / 2, z0 + 0.046], [0.006, h, 0.036])
    f.block(m.woodDark, [sign * 1.139, 0.044, z0 + 0.056], [1.121, 0.088, 0.054])
    f.block(m.woodDark, [sign * 1.683, 0.044, midZ], [0.034, 0.088, depth])
    f.block(m.bronze, [sign * 1.139, 0.09, z0 + 0.079], [1.12, 0.003, 0.007])
    f.block(m.walnut, [sign * 0.54, 1.118, z0 + 0.018], [0.08, 2.236, 0.123], 0.004)
    f.block(m.bronze, [sign * 0.565, 1.117, z0 + 0.08], [0.006, 2.234, 0.005])
    f.block(m.woodDark, [sign * 0.52, 1.075, z0 - 0.067], [0.04, 2.15, 0.13])
    sconce(f, sign * 1.421)
  }
  f.block(m.porchWall, [0, h + 0.05, midZ], [wallX * 2 + 0.24, 0.1, depth + 0.24])
  f.block(m.porchWall, [0, h / 2, z1 + 0.06], [wallX * 2 + 0.24, h, 0.12])
  f.block(m.walnut, [0, 2.193, z0 + 0.018], [1, 0.086, 0.123])
  f.block(m.bronze, [0, 2.222, z0 + 0.08], [1.122, 0.006, 0.005])
  f.block(stone, [0, (2.236 + h) / 2, z0 + 0.024], [1.161, h - 2.236, 0.029])
  f.block(m.bronze, [0, 0.003, DOOR.z + 0.06], [1.002, 0.006, 0.123])
  f.block(m.bronze, [plateX, plateY, z0 + 0.056], [0.518, 0.17, 0.029], 0.009)
  f.wash(m.shade, [plateX, plateY - 0.034, z0 + 0.04], 0.807, 0.349, false)
  f.drum(m.bronze, [0, h - 0.044, 4.374], 0.197, 0.089)
  f.drum(m.opal, [0, h - 0.087, 4.374], 0.18, 0.019)

  f.wash(m.shade, [0, 0.002, 4.218], 1.64, 1.014)
  f.block(mat, [0, 0.013, 4.218], [1.07, 0.024, 0.645], 0.011)
  for (const sign of [-1, 1]) {
    for (const r of [0.016, 0.028]) {
      f.block(m.knitCream, [sign * (0.535 - r), 0.025, 4.218], [0.004, 0.001, 0.645 - 2 * r])
      f.block(m.knitCream, [0, 0.025, 4.218 + sign * (0.3225 - r)], [1.07 - 2 * r, 0.001, 0.004])
    }
  }
  winterVase(f)
  return f.bake()
}

/** 石材门廊，原有暖光常驻，避免走进客厅时切换灯光管线。 */
export function Porch() {
  const pieces = useMemo(buildPorch, [])
  const plateTexture = useMemo(() => createNameplateTexture(coupleConfig.doorPlate), [])
  return (
    <group>
      {pieces.map(({ geometry, material }) => (
        <mesh key={material.uuid} geometry={geometry} material={material} receiveShadow={!material.transparent} />
      ))}
      <mesh position={[plateX, plateY, z0 + 0.071]}>
        <planeGeometry args={[0.501, 0.1566]} />
        <meshStandardMaterial map={plateTexture} roughness={0.54} emissive="#67441d" emissiveMap={plateTexture} emissiveIntensity={0.68} />
      </mesh>
      <pointLight position={[0, h - 0.7, 4.437]} color="#ffbf82" intensity={3.2} distance={7} decay={2} />
    </group>
  )
}
