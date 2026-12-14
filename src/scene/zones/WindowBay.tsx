import { useEffect, useMemo, useRef } from 'react'
import { SPOTS } from '../../data/spots'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useSceneStore } from '../../store/useSceneStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { InteractiveSpot } from '../InteractiveSpot'
import { ROOM } from '../layout'
import { baySeat } from './windowJoinery'
import { StringLights } from '../StringLights'
import { BoatSouvenir } from '../wetland/WishingBoats'

/** 右后落地雪景窗台：木格窗外飘雪，窗边软坐垫、抱枕与星星串灯；点击窗外夜空召唤许愿流星 */
export function WindowBay() {
  const seats = useMemo(baySeat, [])
  const z = -ROOM.halfZ
  const summonMeteor = useAmbienceStore((s) => s.summonMeteor)
  const openModal = useInteractionStore((s) => s.openModal)
  const visited = useSceneStore((s) => s.visited.includes('wetland'))
  const revisit = useSceneStore((s) => s.enterVoyage)
  const pending = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(pending.current), [])

  return (
    <group>
      {/* 窗外夜空：点击召唤许愿流星 */}
      <InteractiveSpot
        spot={SPOTS.window}
        onTrigger={() => {
          if (pending.current !== undefined) return
          summonMeteor()
          const { flyTarget } = useSceneStore.getState()
          pending.current = window.setTimeout(() => {
            pending.current = undefined
            const scene = useSceneStore.getState()
            if (scene.phase === 'explore' && scene.flyTarget === flyTarget && !scene.isGalaxyMode &&
                !useInteractionStore.getState().modal) openModal({ type: 'wish' })
          }, 1150)
        }}
      >
        <mesh position={[2.0, 1.6, z + 0.03]}>
          <planeGeometry args={[3.2, 2.7]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {visited && <BoatSouvenir onSelect={() => revisit('wetland')} />}
      </InteractiveSpot>

      {seats.map(({geometry, material}) =>
        <mesh key={material.uuid} geometry={geometry} material={material}
          castShadow={!material.transparent} receiveShadow={!material.transparent} />
      )}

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
