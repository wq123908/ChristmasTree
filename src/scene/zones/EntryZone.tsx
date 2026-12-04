import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { coupleConfig } from '../../data/coupleConfig'
import { SPOTS } from '../../data/spots'
import { useInteractionStore } from '../../store/useInteractionStore'
import { createCardTexture } from '../../textures/graphics'
import { InteractiveSpot } from '../InteractiveSpot'
import { getMaterials } from '../materials'
import { WBox } from '../WBox'

/** 玄关归家区：衣帽架与围巾、玄关小桌、钥匙托盘与欢迎卡片 */
export function EntryZone() {
  const m = getMaterials()
  const openModal = useInteractionStore((s) => s.openModal)
  const cardTexture = useMemo(
    () => createCardTexture(coupleConfig.welcomeNote, { width: 512, height: 360 }),
    [],
  )
  const cardMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ map: cardTexture, roughness: 0.8, side: THREE.DoubleSide }),
    [cardTexture],
  )

  return (
    <group>
      {/* 玄关小桌 */}
      <WBox size={[0.9, 0.035, 0.36]} position={[-1.4, 0.8, 3.27]} material={m.wood} cast />
      {[
        [-1.8, 3.13],
        [-1.0, 3.13],
        [-1.8, 3.41],
        [-1.0, 3.41],
      ].map(([x, z], i) => (
        <WBox key={i} size={[0.04, 0.78, 0.04]} position={[x, 0.39, z]} material={m.woodDark} cast />
      ))}
      <WBox size={[0.8, 0.02, 0.28]} position={[-1.4, 0.3, 3.27]} material={m.woodLight} />

      {/* 钥匙托盘 */}
      <mesh position={[-1.64, 0.826, 3.27]} material={m.brass} castShadow>
        <cylinderGeometry args={[0.075, 0.06, 0.014, 24]} />
      </mesh>
      <WBox size={[0.05, 0.006, 0.016]} position={[-1.65, 0.836, 3.26]} rotation={[0, 0.5, 0]} material={m.iron} />
      <WBox size={[0.045, 0.006, 0.014]} position={[-1.62, 0.836, 3.29]} rotation={[0, -0.4, 0]} material={m.brass} />

      {/* 欢迎卡片 */}
      <InteractiveSpot spot={SPOTS.entryNote} onTrigger={() => openModal({ type: 'note' })}>
        <mesh position={[-1.18, 0.9, 3.24]} rotation={[-0.32, 0, 0]} material={cardMaterial} castShadow>
          <planeGeometry args={[0.2, 0.14]} />
        </mesh>
        <WBox size={[0.2, 0.008, 0.05]} position={[-1.18, 0.822, 3.27]} material={m.woodDark} />
      </InteractiveSpot>

      {/* 衣帽架 */}
      <group position={[-2.3, 0, 3.15]}>
        <mesh position={[0, 0.015, 0]} material={m.woodDark} castShadow>
          <cylinderGeometry args={[0.17, 0.19, 0.03, 24]} />
        </mesh>
        <mesh position={[0, 0.87, 0]} material={m.woodDark} castShadow>
          <cylinderGeometry args={[0.02, 0.026, 1.72, 12]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2 + 0.6
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.06, 1.6, Math.sin(a) * 0.06]}
              rotation={[Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]}
              material={m.woodDark}
            >
              <cylinderGeometry args={[0.01, 0.012, 0.16, 8]} />
            </mesh>
          )
        })}
        {/* 围巾 */}
        <RoundedBox args={[0.1, 0.62, 0.035]} radius={0.015} smoothness={3} position={[0.075, 1.26, 0.03]} rotation={[0.05, 0.4, 0.04]} material={m.knitRed} castShadow />
        <RoundedBox args={[0.1, 0.5, 0.035]} radius={0.015} smoothness={3} position={[0.05, 1.31, -0.05]} rotation={[-0.05, -0.3, -0.03]} material={m.knitRed} castShadow />
        {/* 毛线帽 */}
        <mesh position={[0, 1.76, 0]} scale={[1, 0.8, 1]} material={m.knitCream} castShadow>
          <sphereGeometry args={[0.095, 16, 12]} />
        </mesh>
        <mesh position={[0, 1.86, 0]} material={m.knitCream}>
          <sphereGeometry args={[0.035, 12, 10]} />
        </mesh>
      </group>

      {/* 室内门垫 */}
      <WBox size={[1.1, 0.014, 0.62]} position={[0, 0.007, 2.95]} material={m.knitMustard} />
    </group>
  )
}
