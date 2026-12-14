import * as THREE from 'three'
import { Furniture, type Position } from './zones/dayFurniture'

const wreathX = 0.481, wreathY = 1.839
const tau = 2 * Math.PI

/** 松针共用一张顶点色网格。每簇沿自己的枝条生长，末端的针叶更浅。 */
function evergreen(f: Furniture) {
  const { m, rng } = f
  const green = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.74 })
  const dark = new THREE.Color('#08362b'), tips = new THREE.Color('#88a061')
  const tint = new THREE.Color()
  const coords: number[] = [], colors: number[] = []
  const at = (a: number, r: number, z: number): Position =>
    [wreathX + Math.cos(a) * r, wreathY + Math.sin(a) * r, z]
  for (const r of [0.161, 0.18, 0.198]) {
    f.rim(m.leaf, [wreathX, wreathY, 0.062], r, 0.016, [0, 0, 0])
  }
  for (let i = 0; i < 130; i++) {
    const a = tau * (i + rng() * 0.7) / 130
    const outward = (i % 3) - 1
    const r = 0.177 + (rng() - 0.5) * 0.046
    const endR = 0.17 + (rng() - 0.5) * 0.022 + outward * 0.039
    const start = new THREE.Vector3(...at(a, r, 0.063 + rng() * 0.017))
    const end = new THREE.Vector3(...at(a + 0.36 + rng() * 0.155, endR, 0.082 + rng() * 0.035))
    f.rod(m.leaf, start.toArray(), end.toArray(), 0.0012, 0.0028)
    const along = end.clone().sub(start).normalize()
    const across = new THREE.Vector3(-along.y, along.x, 0).normalize()
    const base = new THREE.Vector3(), tip = new THREE.Vector3()
    for (let j = 0; j < 38; j++) {
      const t = j / 38
      const length = (0.016 + 0.02 * rng()) * (1 - 0.42 * t)
      const spread = Math.cos(j * 2.4)
      base.lerpVectors(start, end, t)
      tip.copy(base).addScaledVector(along, length * 0.77).addScaledVector(across, length * spread)
      tip.z += Math.sin(j * 2.4) * length * 0.67
      const s = 0.0016 + rng() * 0.0015
      coords.push(
        base.x - across.x * s, base.y - across.y * s, base.z,
        base.x + across.x * s, base.y + across.y * s, base.z, tip.x, tip.y, tip.z,
      )
      tint.lerpColors(dark, tips, (rng() * 0.47 + t * 0.28) ** 1.53)
      colors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b)
      tint.lerp(tips, 0.21)
      colors.push(tint.r, tint.g, tint.b)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  f.put(green, geo, [0, 0, 0])
  for (let i = 0; i < 13; i++) {
    const a = tau * (i + rng() * 0.48) / 13
    const r = 0.155 + rng() * 0.044
    for (let j = 0; j < 3; j++) {
      const [x, y, z] = at(a + j * 0.087, r + (j % 2) * 0.011, 0.111 + rng() * 0.015)
      f.oval(m.raspberry, [x, y, z], [0.009, 0.01, 0.009])
      f.oval(m.woodDark, [x, y + 0.001, z + 0.008], [0.002, 0.002, 0.002])
    }
    if (i % 2) f.oval(m.bronze, at(a + 0.295, r, 0.112), [0.017, 0.017, 0.017])
  }
  for (let i = 0; i < 27; i++) {
    const p = at(tau * (i + 0.34 * rng()) / 27, 0.187 + 0.025 * Math.sin(1.82 * i), 0.113)
    f.oval(m.wick, p, [0.0038, 0.0038, 0.0038])
    f.wash(m.halo, p, 0.059, 0.059, false)
  }
}

function bowAndBells(f: Furniture) {
  const { m } = f
  const silk = new THREE.MeshStandardMaterial({
    color: '#961931', roughness: 0.39, metalness: 0.16, side: THREE.DoubleSide,
  })
  const knot: Position = [wreathX, wreathY + 0.168, 0.154]
  f.block(silk, [wreathX, 2.075, 0.047], [0.048, 0.111, 0.008], 0.003)
  f.block(silk, knot, [0.052, 0.052, 0.041], 0.018, [0.07, -0.12, 0.15])
  for (const side of [-1, 1]) {
    for (const loop of [true, false]) {
      const cloth = new THREE.PlaneGeometry(1, 1, 26, 9)
      const { position, uv } = cloth.attributes
      for (let i = 0; i < position.count; i++) {
        const t = uv.getX(i), edge = uv.getY(i) - 0.5
        const crease = 0.004 * Math.sin(12 * edge + 0.6 * t)
        if (loop) {
          const spread = Math.sin(Math.PI * t)
          position.setXYZ(i,
            side * (0.013 + (0.088 + 0.018 * edge) * spread),
            (0.023 + spread * 0.055) * edge + spread * 0.015,
            0.03 * Math.sin(tau * t) - 0.008 * spread + crease,
          )
        } else {
          position.setXYZ(i,
            side * (0.018 + 0.037 * edge + 0.082 * t + 0.007 * Math.sin(tau * t)),
            -t * (0.138 + side * 0.014) - Math.abs(edge) * 0.044 * t ** 4,
            -0.015 + 0.017 * Math.sin(7.4 * t) + crease,
          )
        }
      }
      cloth.computeVertexNormals()
      f.put(silk, cloth, knot)
    }
    const bell: Position = [wreathX + side * 0.032, wreathY + 0.03 + side * 0.011, 0.129]
    f.rod(m.bronze, knot, [bell[0], bell[1] + 0.05, bell[2]], 0.0013)
    f.lathe(m.bronze, bell, [
      [0.026, 0.002], [0.029, 0], [0.029, 0.005], [0.024, 0.011], [0.021, 0.016],
      [0.02, 0.033], [0.018, 0.04], [0.013, 0.045], [0.007, 0.048], [0, 0.049],
    ])
    f.oval(m.bronze, bell, [0.007, 0.009, 0.007])
    f.rim(m.gold, [bell[0], bell[1] + 0.051, bell[2]], 0.006, 0.0018, [0, 0, 0])
  }
}

function smartLock(f: Furniture, handle: THREE.MeshStandardMaterial) {
  const { m } = f
  const x = 0.891
  for (const sign of [-1, 1]) {
    f.block(m.bronze, [x, 1.101, sign * 0.044], [0.089, 0.411, 0.036], 0.016)
    f.block(m.obsidian, [x, 1.101, sign * 0.062], [0.082, 0.402, 0.021], 0.01)
    f.rod(handle, [x, 1.006, sign * 0.072], [x, 1.006, sign * 0.126], 0.019)
    f.block(handle, [x - 0.06, 1.006, sign * 0.129], [0.164, 0.032, 0.029], 0.014)
    f.block(m.obsidian, [x - 0.068, 1.006, sign * 0.143], [0.125, 0.019, 0.0035], 0.0015)
  }
  f.wash(m.shade, [x - 0.02, 1.072, 0.034], 0.26, 0.69, false)
  f.rim(m.opal, [x, 1.246, 0.073], 0.019, 0.0014, [0, 0, 0])
  f.rod(m.iron, [x, 1.246, 0.072], [x, 1.246, 0.075], 0.012)
  for (let i = 0; i < 12; i++) {
    f.oval(m.opal, [x + ((i % 3) - 1) * 0.022, 1.195 - Math.floor(i / 3) * 0.027, 0.073], [0.002, 0.002, 0.001])
  }
}

export function makeDoor(handle: THREE.MeshStandardMaterial) {
  const f = new Furniture()
  const { m } = f
  f.block(m.walnut, [0.5, 1.068, 0], [0.997, 2.124, 0.062], 0.005)
  for (const direction of [-1, 1]) {
    for (const x of [0.079, 0.809]) {
      f.block(m.woodDark, [x, 1.067, direction * 0.031], [0.018, 2.115, 0.003])
      f.block(m.bronze, [x, 1.067, direction * 0.033], [0.003, 2.115, 0.002])
    }
    for (let i = 0; i < 7; i++) {
      f.block(m.woodDark, [0.099 + i * 0.011, 1.067, direction * 0.032], [0.005, 2.115, 0.004])
    }
  }
  for (const y of [0.28, 1.06, 1.86]) f.drum(m.bronze, [0, y, 0.03], 0.012, 0.1)
  smartLock(f, handle)
  f.wash(m.shade, [wreathX, wreathY - 0.026, 0.035], 0.741, 0.708, false)
  evergreen(f)
  bowAndBells(f)
  return f.bake().map((part) => ({
    ...part,
    pickable: [m.walnut, m.obsidian, handle].some((material) => material === part.material),
  }))
}
