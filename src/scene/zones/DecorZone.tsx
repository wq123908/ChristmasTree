import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createRng } from '../../textures/canvasKit'
import { useFrame } from '@react-three/fiber'
import { getTextures } from '../assets'
import { galaxyMorph } from '../galaxyState'
import { getMaterials } from '../materials'
import { WBox } from '../WBox'

const BOOK_COLORS = ['#4a1c22', '#1c2a44', '#2c3a2a', '#b8a888', '#3a2a22', '#6b4a2e', '#243447', '#7a6a52']

/** 圆形厚织绒地毯：多边形圆润轮廓，替换掉原来的方块地毯 */
export function RoundRug() {
  const t = getTextures()
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: t.roundRug.map,
        roughnessMap: t.roundRug.roughnessMap,
        bumpMap: t.roundRug.bumpMap,
        bumpScale: 2.2,
        roughness: 1,
      }),
    [t],
  )
  return (
    <mesh position={[2.72, 0.018, -0.2]} material={material} receiveShadow>
      <cylinderGeometry args={[1.46, 1.48, 0.036, 56]} />
    </mesh>
  )
}

type Book = { x: number; y: number; z: number; w: number; h: number; d: number; tilt: number; color: string }

/** 书桌旁的开放式书架：带暖光灯带、书本摆件与小绿植 */
export function Bookshelf() {
  const m = getMaterials()
  const books = useRef<THREE.InstancedMesh>(null)
  const shelfLight = useRef<THREE.PointLight>(null)
  useFrame(() => {
    // 星河态：书架灯带收暗
    const k = 1 - 0.6 * galaxyMorph.value
    led.color.setRGB(1.7 * k, 1.2 * k, 0.72 * k + 0.2 * galaxyMorph.value)
    if (shelfLight.current) shelfLight.current.intensity = 0.9 * k
  })
  const led = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.2, 0.72) }), [])
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2f5a3c', roughness: 0.55 }), [])

  const X = -3.84
  const Z = -2.15
  const depth = 0.3
  const width = 0.82
  const height = 2.1
  const shelves = [0.08, 0.46, 0.84, 1.22, 1.6, 1.98]

  const bookList = useMemo<Book[]>(() => {
    const rng = createRng(2026)
    const list: Book[] = []
    for (let s = 0; s < shelves.length - 1; s++) {
      const baseY = shelves[s] + 0.018
      let z = Z - width / 2 + 0.05
      const end = Z + width / 2 - 0.05
      while (z < end - 0.04) {
        if (rng() < 0.16) {
          z += 0.05 + rng() * 0.1
          continue
        }
        const w = 0.022 + rng() * 0.03
        const h = 0.2 + rng() * 0.1
        const lean = rng() < 0.12 ? (rng() - 0.5) * 0.3 : 0
        list.push({
          x: X + 0.02 + rng() * 0.03,
          y: baseY + h / 2,
          z: z + w / 2,
          w,
          h,
          d: 0.16 + rng() * 0.05,
          tilt: lean,
          color: BOOK_COLORS[Math.floor(rng() * BOOK_COLORS.length)],
        })
        z += w + 0.003
      }
    }
    return list
  }, [])

  useLayoutEffect(() => {
    const mesh = books.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    bookList.forEach((book, i) => {
      dummy.position.set(book.x, book.y, book.z)
      dummy.rotation.set(book.tilt, 0, 0)
      dummy.scale.set(book.d, book.h, book.w)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color.set(book.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [bookList])

  return (
    <group>
      {/* 侧板、背板与层板 */}
      <WBox size={[depth, height, 0.03]} position={[X, height / 2, Z - width / 2]} material={m.woodDark} cast />
      <WBox size={[depth, height, 0.03]} position={[X, height / 2, Z + width / 2]} material={m.woodDark} cast />
      <WBox size={[0.02, height, width]} position={[X - depth / 2 + 0.01, height / 2, Z]} material={m.woodDark} />
      {shelves.map((y) => (
        <WBox key={y} size={[depth, 0.028, width]} position={[X, y, Z]} material={m.wood} cast />
      ))}

      {/* 每层后上方的暖光灯带 */}
      {shelves.slice(1).map((y) => (
        <mesh key={`led${y}`} position={[X - depth / 2 + 0.03, y - 0.024, Z]} material={led}>
          <boxGeometry args={[0.012, 0.01, width - 0.06]} />
        </mesh>
      ))}
      <pointLight ref={shelfLight} position={[X + 0.12, 1.25, Z]} color="#ffc98a" intensity={0.9} distance={3} decay={2} />

      {/* 书本 */}
      <instancedMesh ref={books} args={[undefined, undefined, bookList.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>

      {/* 层板上的小绿植 */}
      <group position={[X + 0.02, shelves[3] + 0.014, Z + 0.22]}>
        <mesh position={[0, 0.04, 0]} material={m.ceramic}>
          <cylinderGeometry args={[0.045, 0.036, 0.08, 16]} />
        </mesh>
        {[
          [0, 0.13, 0, 0.055],
          [0.035, 0.11, 0.02, 0.04],
          [-0.03, 0.12, -0.02, 0.042],
        ].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} material={leaf}>
            <sphereGeometry args={[r, 12, 10]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** 窗边的落地绿植：圆润的大叶片，给房间增加生气 */
export function FloorPlant() {
  const m = getMaterials()
  const leaf = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#2c5a3d', roughness: 0.5, side: THREE.DoubleSide }),
    [],
  )
  const leaves = useMemo(() => {
    const rng = createRng(77)
    return Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + rng() * 0.5
      const reach = 0.22 + rng() * 0.26
      const y = 0.55 + rng() * 0.75
      return { a, reach, y, size: 0.1 + rng() * 0.06, tilt: 0.5 + rng() * 0.5 }
    })
  }, [])

  return (
    <group position={[-1.25, 0, -3.12]}>
      <mesh position={[0, 0.17, 0]} material={m.ceramic} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.13, 0.34, 24]} />
      </mesh>
      <mesh position={[0, 0.345, 0]} material={m.stone}>
        <cylinderGeometry args={[0.16, 0.16, 0.01, 24]} />
      </mesh>
      {leaves.map((l, i) => (
        <group key={i} rotation={[0, l.a, 0]}>
          <mesh position={[0, l.y / 2 + 0.17, l.reach / 2]} rotation={[Math.atan2(l.reach, l.y), 0, 0]} material={m.woodDark}>
            <cylinderGeometry args={[0.006, 0.009, Math.hypot(l.reach, l.y), 6]} />
          </mesh>
          <mesh
            position={[0, l.y + 0.17, l.reach]}
            rotation={[l.tilt - 0.3, 0, 0]}
            scale={[l.size * 0.55, 0.012, l.size * 1.9]}
            material={leaf}
            castShadow
          >
            <sphereGeometry args={[1, 14, 10]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
