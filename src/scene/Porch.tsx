import { useMemo } from 'react'
import * as THREE from 'three'
import { coupleConfig } from '../data/coupleConfig'
import { createNameplateTexture } from '../textures/graphics'
import { DOOR, PORCH } from './layout'
import { getMaterials } from './materials'
import { WBoxFromTo } from './WBox'

/** 门廊：微暗的归家前厅，吊灯、门牌与门垫 */
export function Porch() {
  const m = getMaterials()
  const plateTexture = useMemo(() => createNameplateTexture(coupleConfig.doorPlate), [])
  const plateMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: plateTexture,
        roughness: 0.55,
        emissive: new THREE.Color('#3b2a14'),
        emissiveMap: plateTexture,
        emissiveIntensity: 0.85,
      }),
    [plateTexture],
  )
  const lanternMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#2b211c', roughness: 0.6, metalness: 0.4 }),
    [],
  )
  const lanternGlow = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.74, 0.38) }),
    [],
  )

  const px = PORCH.halfX
  const z0 = PORCH.from
  const z1 = PORCH.to
  const h = PORCH.height
  const frameZ = DOOR.z + 0.12

  return (
    <group>
      {/* 地板、侧墙、天花板与背墙 */}
      <WBoxFromTo from={[-px, -0.1, z0]} to={[px, 0, z1]} material={m.porchFloor} tile={1.7} />
      <WBoxFromTo from={[-px - 0.12, 0, z0]} to={[-px, h, z1]} material={m.porchWall} tile={2.2} />
      <WBoxFromTo from={[px, 0, z0]} to={[px + 0.12, h, z1]} material={m.porchWall} tile={2.2} />
      <WBoxFromTo from={[-px - 0.12, h, z0]} to={[px + 0.12, h + 0.1, z1 + 0.12]} material={m.porchWall} tile={2.2} />
      <WBoxFromTo from={[-px - 0.12, 0, z1]} to={[px + 0.12, h, z1 + 0.12]} material={m.porchWall} tile={2.2} />

      {/* 门廊内的房屋外墙：统一成深色，衬托门缝暖光 */}
      <WBoxFromTo from={[-px, 0, frameZ - 0.005]} to={[-0.6, h, frameZ + 0.004]} material={m.porchWall} tile={2.2} />
      <WBoxFromTo from={[0.6, 0, frameZ - 0.005]} to={[px, h, frameZ + 0.004]} material={m.porchWall} tile={2.2} />
      <WBoxFromTo from={[-0.6, 2.25, frameZ - 0.005]} to={[0.6, h, frameZ + 0.004]} material={m.porchWall} tile={2.2} />

      {/* 门套 */}
      <WBoxFromTo from={[-0.6, 0, frameZ]} to={[-0.5, 2.25, frameZ + 0.05]} material={m.woodDark} cast />
      <WBoxFromTo from={[0.5, 0, frameZ]} to={[0.6, 2.25, frameZ + 0.05]} material={m.woodDark} cast />
      <WBoxFromTo from={[-0.6, 2.15, frameZ]} to={[0.6, 2.25, frameZ + 0.05]} material={m.woodDark} cast />

      {/* 门牌 */}
      <mesh position={[0.98, 1.62, frameZ + 0.012]} material={plateMaterial}>
        <planeGeometry args={[0.46, 0.145]} />
      </mesh>
      <WBoxFromTo from={[0.98 - 0.24, 1.62 - 0.082, frameZ]} to={[0.98 + 0.24, 1.62 + 0.082, frameZ + 0.01]} material={m.woodDark} />

      {/* 门垫 */}
      <WBoxFromTo from={[-0.5, 0, 3.95]} to={[0.5, 0.018, 4.5]} material={m.knitRed} />

      {/* 吊灯 */}
      <group position={[0, h, 4.3]}>
        <mesh position={[0, -0.36, 0]} material={lanternMaterial}>
          <cylinderGeometry args={[0.006, 0.006, 0.72, 6]} />
        </mesh>
        <mesh position={[0, -0.74, 0]} material={lanternMaterial}>
          <cylinderGeometry args={[0.07, 0.09, 0.03, 8]} />
        </mesh>
        <mesh position={[0, -0.84, 0]} material={lanternGlow}>
          <cylinderGeometry args={[0.045, 0.045, 0.17, 12]} />
        </mesh>
        <mesh position={[0, -0.94, 0]} material={lanternMaterial}>
          <cylinderGeometry args={[0.075, 0.06, 0.03, 8]} />
        </mesh>
      </group>
      <pointLight position={[0, h - 0.95, 4.3]} color="#ffb46b" intensity={3.2} distance={7} decay={2} />
    </group>
  )
}
