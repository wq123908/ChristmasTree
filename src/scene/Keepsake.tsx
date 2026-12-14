import type { ReactNode } from 'react'
import { keepsakes, type SpotMeta } from '../data/spots'
import { useInteractionStore } from '../store/useInteractionStore'
import { InteractiveSpot } from './InteractiveSpot'

type Props = {
  id: keyof typeof keepsakes
  position: SpotMeta['position']
  size: SpotMeta['position']
  children: ReactNode
}

export function Keepsake({ id, position, size, children }: Props) {
  return (
    <InteractiveSpot spot={keepsakes[id]} hit={{ position, size }}
      onTrigger={() => useInteractionStore.getState().openModal({ type: 'keepsake', id })}>
      <group position={position}>{children}</group>
    </InteractiveSpot>
  )
}
