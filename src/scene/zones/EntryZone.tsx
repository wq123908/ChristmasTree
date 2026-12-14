import { useMemo } from 'react'
import * as THREE from 'three'
import { coupleConfig } from '../../data/coupleConfig'
import { SPOTS } from '../../data/spots'
import { useInteractionStore } from '../../store/useInteractionStore'
import { createCardTexture } from '../../textures/graphics'
import { InteractiveSpot } from '../InteractiveSpot'
import { Furniture, type Position } from './dayFurniture'

/** 钥匙胚的平面轮廓，匙环穿过匙头圆孔。 */
function houseKey(f: Furniture, x: number, z: number, angle: number, brass: boolean) {
  const { m } = f
  const metal = brass ? m.bronze : m.steel
  const shape = new THREE.Shape()
  shape.moveTo(0.011, 0.009)
  shape.bezierCurveTo(0.006, 0.021, -0.016, 0.018, -0.016, 0)
  shape.bezierCurveTo(-0.016, -0.018, 0.006, -0.021, 0.011, -0.009)
  for (const [u, v] of [
    [0.016, -0.009], [0.016, -0.006], [0.025, -0.006], [0.028, -0.003],
    [0.032, -0.006], [0.035, -0.006], [0.038, -0.002], [0.042, -0.006],
    [0.048, -0.006], [0.052, -0.002], [0.055, -0.005], [0.06, 0],
    [0.055, 0.006], [0.016, 0.006], [0.016, 0.009],
  ]) shape.lineTo(u, v)
  shape.closePath()
  const hole = new THREE.Path()
  hole.absarc(-0.007, 0, 0.0046, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  const blank = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0029, bevelThickness: 0.00042, bevelSize: 0.00042, bevelSegments: 2, curveSegments: 10,
  })
  blank.rotateX(-Math.PI / 2).rotateY(angle)
  f.put(metal, blank, [x, 0.8285, z])
  const p = (u: number, y: number, v = 0): Position => [
    x + u * Math.cos(angle) + v * Math.sin(angle), y, z - u * Math.sin(angle) + v * Math.cos(angle),
  ]
  f.rod(m.iron, p(0.016, 0.83172, -0.002), p(0.054, 0.83172, -0.002), 0.00068)
  const ring = new THREE.TorusGeometry(0.018, 0.00135, 7, 36)
  ring.rotateX(Math.PI / 2).rotateZ(0.16).rotateY(angle)
  f.put(metal, ring, p(-0.025, 0.8324))
  f.drum(brass ? m.raspberry : m.sage, p(0.003, 0.8321), 0.0056, 0.0008)
}

function entryFurniture() {
  const f = new Furniture()
  const { m } = f
  f.block(m.walnut, [-1.4, 0.8, 3.27], [0.9, 0.035, 0.36], 0.012)
  f.block(m.woodDark, [-1.4, 0.726, 3.268], [0.842, 0.116, 0.316], 0.009)
  for (const x of [-1.607, -1.193]) {
    f.block(m.walnut, [x, 0.729, 3.105], [0.409, 0.105, 0.023], 0.006)
    f.rod(m.bronze, [x, 0.729, 3.095], [x, 0.729, 3.066], 0.009)
    f.oval(m.bronze, [x, 0.729, 3.066], [0.021, 0.014, 0.009])
  }
  for (const x of [-1.792, -1.008]) for (const z of [3.146, 3.392]) {
    f.drum(m.woodDark, [x, 0.38, z], 0.026, 0.692, 0.014)
    f.drum(m.bronze, [x, 0.027, z], 0.015, 0.054)
  }
  f.block(m.walnut, [-1.4, 0.245, 3.27], [0.805, 0.021, 0.28], 0.008)
  f.wash(m.shade, [-1.4, 0.006, 3.221], 1.24, 0.55)

  // 浅口瓷盘的前缘压低，斜向俯看也能辨认红绿两枚珐琅。
  f.wash(m.shade, [-1.591, 0.818, 3.213], 0.382, 0.235)
  f.lathe(m.porcelain, [-1.591, 0.8175, 3.213], [
    [0, 0], [0.085, 0], [0.109, 0.004], [0.127, 0.015], [0.126, 0.018],
    [0.119, 0.017], [0.103, 0.011], [0.092, 0.009], [0, 0.009],
  ], [1, 1, 0.68])
  const lip = new THREE.TorusGeometry(0.123, 0.0016, 6, 48)
  lip.rotateX(Math.PI / 2).scale(1, 1, 0.68)
  f.put(m.bronze, lip, [-1.591, 0.8351, 3.213])
  houseKey(f, -1.615, 3.188, -0.18, true)
  houseKey(f, -1.582, 3.238, 0.17, false)

  // 桌角的小瓷瓶和冬青。
  f.lathe(m.sage, [-1.773, 0.8175, 3.36], [
    [0, 0], [0.035, 0], [0.047, 0.012], [0.055, 0.06], [0.048, 0.092],
    [0.021, 0.129], [0.018, 0.162], [0.014, 0.162], [0.014, 0.111],
  ])
  f.rim(m.bronze, [-1.773, 0.979, 3.36], 0.016, 0.002)
  for (const [dx, h, dz] of [[0.085, 0.16, -0.024], [-0.04, 0.225, -0.014], [0.048, 0.116, 0.025]]) {
    const p = (t: number): Position => [-1.773 + dx * t, 0.976 + h * t, 3.36 + dz * t]
    f.rod(m.leaf, p(-0.07), p(1), 0.0015)
    for (let i = 0; i < 5; i++) {
      f.sprig(p(0.18 + i * 0.147), 0.057, i * 2.385, 0.447, 0.014, i % 2 === 0)
      const [x, y, z] = p(0.907 + i * 0.022)
      f.oval(m.raspberry, [x + 0.008 * Math.sin(i * 2.2), y, z + 0.008 * Math.cos(i * 2.2)], [0.007, 0.007, 0.007])
    }
  }

  // 玄关挂衣架与围巾、毛线帽
  f.drum(m.woodDark, [-2.3, 0.015, 3.15], 0.17, 0.03, 0.19)
  f.drum(m.woodDark, [-2.3, 0.87, 3.15], 0.02, 1.72, 0.026)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.6
    const end: Position = [-2.3 + 0.12 * Math.cos(a), 1.656, 3.15 + 0.12 * Math.sin(a)]
    f.rod(m.woodDark, [-2.3, 1.534, 3.15], end, 0.011)
    f.oval(m.bronze, end, [0.014, 0.014, 0.014])
  }
  f.block(m.knitRed, [-2.225, 1.26, 3.18], [0.1, 0.62, 0.035], 0.015, [0.05, 0.4, 0.04])
  f.block(m.knitRed, [-2.25, 1.31, 3.1], [0.1, 0.5, 0.035], 0.015, [-0.05, -0.3, -0.03])
  f.oval(m.knitCream, [-2.3, 1.76, 3.15], [0.095, 0.076, 0.095])
  f.rim(m.knitCream, [-2.3, 1.75, 3.15], 0.092, 0.014)
  f.oval(m.knitCream, [-2.3, 1.86, 3.15], [0.035, 0.035, 0.035])
  f.block(m.knitMustard, [0, 0.007, 2.95], [1.1, 0.014, 0.62], 0.005)
  return f.bake()
}

/** 玄关归家区：衣帽架与围巾、玄关小桌、钥匙托盘与欢迎卡片 */
export function EntryZone() {
  const openModal = useInteractionStore((s) => s.openModal)
  const parts = useMemo(entryFurniture, [])
  const cardTexture = useMemo(
    () => createCardTexture(coupleConfig.welcomeNote, { width: 704, height: 352 }),
    [],
  )
  return (
    <group>
      {parts.map(({ geometry, material }) => (
        <mesh key={material.uuid} geometry={geometry} material={material} castShadow={!material.transparent} receiveShadow={!material.transparent} />
      ))}
      <InteractiveSpot
        spot={SPOTS.entryNote}
        onTrigger={() => openModal({ type: 'note' })}
        hit={{ position: [-1.368, 0.913, 3.227], size: [0.741, 0.258, 0.202] }}
      >
        {/* 卡纸局部正面为 +Z。先朝客厅转身，再仰起纸面，对准玄关导览机位。 */}
        <group position={SPOTS.entryNote.position} rotation-y={Math.PI - 0.26}>
          <mesh position={[0, -0.091, 0.028]} castShadow>
            <boxGeometry args={[0.242, 0.023, 0.062]} />
            <meshStandardMaterial color="#623c2d" roughness={0.47} />
          </mesh>
          <mesh position={[0, -0.081, 0.045]}>
            <boxGeometry args={[0.241, 0.006, 0.01]} />
            <meshStandardMaterial color="#d8b076" metalness={0.59} roughness={0.25} />
          </mesh>
          <group rotation-x={-0.342}>
            <mesh castShadow>
              <boxGeometry args={[0.346, 0.173, 0.0032]} />
              <meshStandardMaterial color="#e6d3b2" roughness={0.83} />
            </mesh>
            <mesh position={[0, 0, 0.0018]}>
              <planeGeometry args={[0.345, 0.1725]} />
              <meshStandardMaterial map={cardTexture} emissiveMap={cardTexture} emissive="#fff2d8" emissiveIntensity={0.17} roughness={0.86} />
            </mesh>
          </group>
        </group>
      </InteractiveSpot>
    </group>
  )
}
