import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { doorways, zoneAt, type Doorway, type Zone } from '../data/apartment'

export function doorDistance(x: number, z: number, d: Doorway) {
  return Math.hypot(x - d.x, Math.max(d.from - z, 0, z - d.to))
}

/** 移门打开前预留半米渲染距离，走进房间后保留室内物件。 */
export function RoomContents({ zone, children }: { zone: Zone; children: ReactNode }) {
  const ref = useRef<Group>(null)
  const door = doorways.find((d) => d.zone === zone)
  useFrame(({ camera }) => {
    if (!ref.current || !door) return
    const { x, z } = camera.position
    const current = zoneAt(x, z)
    ref.current.visible = current === zone || (current === 'living' && doorDistance(x, z, door) < 2.85)
  })
  return <group ref={ref}>{children}</group>
}
