import { useMemo } from 'react'
import type { ThreeElements } from '@react-three/fiber'
import * as THREE from 'three'
import { worldUVBox } from './geo'

type WBoxProps = {
  size: [number, number, number]
  position: [number, number, number]
  material: THREE.Material
  /** 传入后按世界坐标铺贴 UV（墙体、地板等大面积表面用） */
  tile?: number
  cast?: boolean
  receive?: boolean
} & Omit<ThreeElements['mesh'], 'args' | 'geometry' | 'material' | 'position'>

/** 盒子网格：默认普通 UV；带 tile 时按世界坐标连续铺贴 */
export function WBox({ size, position, material, tile, cast = false, receive = true, ...rest }: WBoxProps) {
  const geometry = useMemo(
    () => (tile ? worldUVBox(size, position, tile) : new THREE.BoxGeometry(size[0], size[1], size[2])),
    [size[0], size[1], size[2], position[0], position[1], position[2], tile],
  )
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={position}
      castShadow={cast}
      receiveShadow={receive}
      {...rest}
    />
  )
}

/** 用 min/max 坐标描述的盒子（建模时更直观） */
export function WBoxFromTo({
  from,
  to,
  material,
  tile,
  cast,
  receive,
  ...rest
}: {
  from: [number, number, number]
  to: [number, number, number]
  material: THREE.Material
  tile?: number
  cast?: boolean
  receive?: boolean
} & Omit<ThreeElements['mesh'], 'args' | 'geometry' | 'material' | 'position'>) {
  const size: [number, number, number] = [
    Math.abs(to[0] - from[0]),
    Math.abs(to[1] - from[1]),
    Math.abs(to[2] - from[2]),
  ]
  const position: [number, number, number] = [
    (from[0] + to[0]) / 2,
    (from[1] + to[1]) / 2,
    (from[2] + to[2]) / 2,
  ]
  return <WBox size={size} position={position} material={material} tile={tile} cast={cast} receive={receive} {...rest} />
}
