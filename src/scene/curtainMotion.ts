import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import { gardenDoor } from '../data/apartment'
import { useAmbienceStore } from '../store/useAmbienceStore'

// 留出门框与窗纱之间的净空。纱帘从左右墙边往花园门方向展开。
export const panels = [
  { anchor: -3.96, end: gardenDoor[0] - 0.042, bundle: 0.65, pleats: 13 },
  { anchor: 3.96, end: gardenDoor[1] + 0.042, bundle: 0.83, pleats: 19 },
]

/** 窗帘电机和透过窗纱的光共用同一段行程。0 为全开，1 为合拢。 */
export function useCurtainProgress() {
  const motor = useRef<number>(Number(useAmbienceStore.getState().curtains))
  const progress = useRef(motor.current)
  useFrame((_, dt) => {
    const target = Number(useAmbienceStore.getState().curtains)
    const step = Math.min(dt, 0.08) / 1.65
    motor.current += MathUtils.clamp(target - motor.current, -step, step)
    progress.current = MathUtils.smoothstep(motor.current, 0, 1)
  })
  return progress
}
