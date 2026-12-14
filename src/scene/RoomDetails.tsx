import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { moods, useAmbienceStore } from '../store/useAmbienceStore'
import { roomIds, rooms } from '../data/apartment'
import { galaxyMorph } from './galaxyState'
import { getMaterials } from './materials'
import { architecture } from './Room'
import { loungeCeiling } from './loungeCeiling'
import { arrival } from './arrival'

function buildCoves() {
  const { box, finish } = architecture()
  const m = getMaterials()
  const strip = new THREE.MeshBasicMaterial({ color: 0 })
  const lens = new THREE.MeshBasicMaterial({ color: 0 })
  // 吊顶内侧的光带与阴影缝分层收口
  for (const id of roomIds) {
    if (id === 'garden') continue
    const [x0,x1,z0,z1] = rooms[id].rect
    const r = id === 'living' ? 0.42 : 0.27
    for (const side of [-1,1]) {
      const x = side < 0 ? x0 : x1
      const z = side < 0 ? z0 : z1
      const xi = x-side*r
      const zi = z-side*r
      box(m.ceiling, [x,xi,z0+r,z1-r],3.225,3.34)
      box(m.ceiling, [x0,x1,z,zi],3.225,3.34)
      if (id === 'living') {
        // 叠级挑檐压住灯带下缘，抬头时看到窄边和反射在顶上的一圈光。
        box(m.ceiling, [xi,xi-side*0.057,z0+r,z1-r],3.24,3.277)
        box(m.ceiling, [x0+r+0.057,x1-r-0.057,zi,zi-side*0.057],3.24,3.277)
        box(m.iron, [xi,xi-side*0.005,z0+r,z1-r],3.278,3.292)
        box(m.iron, [x0+r+0.005,x1-r-0.005,zi,zi-side*0.005],3.278,3.292)
      }
      box(strip, [xi,xi-side*0.017,z0+r,z1-r],3.31,3.336)
      box(strip, [x0+r,x1-r,zi,zi-side*0.017],3.31,3.336)
      if (id === 'living') continue
      for (const part of [0.22,0.5,0.78]) {
        const along = z0+(z1-z0)*part
        const cx = x-side*r*0.58
        box(m.iron, [cx-0.043,cx+0.043,along-0.075,along+0.075],3.221,3.227)
        box(strip, [cx-0.018,cx+0.018,along-0.05,along+0.05],3.22,3.222)
      }
    }
  }
  box(m.woodDark,[0.67,3.98,3.454,3.49],0.08,3.224)
  for (let i=0; i<43; i++) {
    const x=0.7+i*0.077
    box(i%14===0 ? m.brass : m.doorPanel,[x,x+0.041,3.424,3.456],0.08,3.224,1.45)
  }
  return { geometry: [...finish(), ...loungeCeiling(lens)], strip, lens }
}

export function RoomDetails() {
  const { geometry, strip, lens } = useMemo(buildCoves, [])
  const level = useRef(1)
  useFrame((_, delta) => {
    level.current = THREE.MathUtils.damp(level.current, moods[useAmbienceStore.getState().mood].light, 4, delta)
    const power = level.current * (1 - galaxyMorph.value)
    strip.color.setRGB(3.2,1.88,0.85).multiplyScalar(power * arrival.cove)
    lens.color.setRGB(4.2,3.05,1.9).multiplyScalar(power * arrival.lounge)
  })
  return <>{geometry.map(({geometry,material}) =>
    <mesh key={geometry.uuid} geometry={geometry} material={material} receiveShadow />
  )}</>
}

export { SheerCurtains } from './Curtains'
