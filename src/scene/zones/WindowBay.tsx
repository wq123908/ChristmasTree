import { RoundedBox } from '@react-three/drei'
import { SPOTS } from '../../data/spots'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { InteractiveSpot } from '../InteractiveSpot'
import { ROOM } from '../layout'
import { getMaterials } from '../materials'
import { StringLights } from '../StringLights'
import { WBoxFromTo } from '../WBox'

/** 右后落地雪景窗台：木格窗外飘雪，窗边软坐垫、抱枕与星星串灯；点击窗外夜空召唤许愿流星 */
export function WindowBay() {
  const m = getMaterials()
  const z = -ROOM.halfZ
  const summonMeteor = useAmbienceStore((s) => s.summonMeteor)
  const openModal = useInteractionStore((s) => s.openModal)

  return (
    <group>
      {/* 窗外夜空：点击召唤许愿流星 */}
      <InteractiveSpot
        spot={SPOTS.window}
        onTrigger={() => {
          summonMeteor()
          window.setTimeout(() => openModal({ type: 'wish' }), 2000)
        }}
      >
        <mesh position={[2.0, 1.6, z + 0.03]}>
          <planeGeometry args={[3.2, 2.7]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </InteractiveSpot>

      {/* 窗台木凳与软垫 */}
      <WBoxFromTo from={[0.6, 0, z + 0.05]} to={[3.4, 0.4, z + 0.65]} material={m.wood} cast />
      <RoundedBox args={[2.72, 0.1, 0.56]} radius={0.04} smoothness={4} position={[2.0, 0.45, z + 0.36]} material={m.knitCream} castShadow receiveShadow />

      {/* 抱枕 */}
      <RoundedBox args={[0.36, 0.32, 0.13]} radius={0.05} smoothness={4} position={[1.05, 0.66, z + 0.2]} rotation={[-0.25, 0.2, 0]} material={m.knitRed} castShadow />
      <RoundedBox args={[0.34, 0.3, 0.13]} radius={0.05} smoothness={4} position={[2.05, 0.65, z + 0.18]} rotation={[-0.28, -0.1, 0]} material={m.knitMustard} castShadow />
      <RoundedBox args={[0.36, 0.32, 0.13]} radius={0.05} smoothness={4} position={[2.95, 0.66, z + 0.2]} rotation={[-0.25, -0.25, 0]} material={m.knitGreen} castShadow />

      {/* 窗顶星星串灯 */}
      <StringLights
        points={[
          [0.46, 2.9, z + 0.1],
          [1.2, 2.76, z + 0.12],
          [2.0, 2.72, z + 0.12],
          [2.8, 2.77, z + 0.12],
          [3.54, 2.9, z + 0.1],
        ]}
        count={26}
        bulbSize={0.02}
        color={[1.0, 0.86, 0.55]}
      />
    </group>
  )
}
