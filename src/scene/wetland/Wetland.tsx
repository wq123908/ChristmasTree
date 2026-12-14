import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { AlpineHorizon } from './AlpineHorizon'
import { Fireflies } from './Fireflies'
import { Habitat } from './Habitat'
import { MirrorLake } from './MirrorLake'
import { nightNoise, NorthernSky } from './NorthernSky'
import { Wings } from './Wings'
import { WishingBoats } from './WishingBoats'

export function Wetland({ active }: { active: boolean }) {
  const reflection = useRef<T.Scene>(null)
  const noise = useMemo(nightNoise, [])
  useEffect(() => () => noise.dispose(), [noise])

  return (
    <>
      <scene ref={reflection}>
        <NorthernSky noise={noise} />
        <AlpineHorizon />
        <Habitat />
        <Wings active={active} />
        <WishingBoats />
        <Fireflies />
      </scene>
      <MirrorLake world={reflection} noise={noise} active={active} />
    </>
  )
}
