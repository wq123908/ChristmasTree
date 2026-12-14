import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SPOTS } from '../../data/spots'
import { makeCanvas, toTexture } from '../../textures/canvasKit'
import { InteractiveSpot } from '../InteractiveSpot'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { Furniture, type Position } from './dayFurniture'
import { readingLight } from '../arrival'

/** 熔制乳白玻璃，压制的细棱从腰部逐渐收束到顶端。 */
function globe(radius: number) {
  const geo = new THREE.SphereGeometry(radius, 112, 28)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    const ridge = 1 + 0.01 * Math.cos(u * Math.PI * 56) * Math.sin(v * Math.PI)
    position.setXYZ(i, position.getX(i) * ridge, position.getY(i) * 0.915, position.getZ(i) * ridge)
  }
  geo.computeVertexNormals()
  return geo
}

function buildLamp() {
  const f = new Furniture()
  const { m } = f
  const { canvas, ctx } = makeCanvas(8, 128)
  const gradient = ctx.createLinearGradient(0, 0, 0, 128)
  gradient.addColorStop(0, '#efa96c')
  gradient.addColorStop(0.35, '#ffe1ad')
  gradient.addColorStop(0.64, '#ffefcf')
  gradient.addColorStop(0.92, '#ffa55f')
  gradient.addColorStop(1, '#a2552c')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 8, 128)
  const glass = new THREE.MeshStandardMaterial({
    color: '#e6d8bd', roughness: 0.33, emissive: '#fff7e9',
    emissiveMap: toTexture(canvas, { colorSpace: THREE.SRGBColorSpace }),
    emissiveIntensity: 0, envMapIntensity: 0.64,
  })
  const axis: Position = [0, 0, 0]
  const bronze = new THREE.MeshStandardMaterial({ color: '#a97d48', roughness: 0.3, metalness: 0.84 })
  // 洞石配重底座，边缘磨圆，金属管穿过底座上方的黄铜圈。
  f.wash(m.shade, [0, 0.0018, 0], 0.86, 0.86)
  f.drum(m.iron, [0, 0.007, 0], 0.179, 0.014)
  f.lathe(m.limestone, axis, [[0.178,0.011],[0.193,0.016],[0.197,0.024],[0.197,0.062],[0.193,0.069],[0.184,0.073],[0,0.073]])
  f.rim(bronze, [0,0.022,0], 0.197, 0.002)
  f.lathe(bronze, axis, [[0.061,0.072],[0.061,0.077],[0.04,0.084],[0.029,0.103],[0.029,0.15],[0.014,0.155]])
  f.drum(m.iron, [0, 0.642, 0], 0.014, 1.02)
  f.drum(bronze, [0, 1.105, 0], 0.018, 0.096)
  for (const y of [0.161, 0.174, 1.049]) f.rim(bronze, [0,y,0], 0.014, 0.0019)
  // 两支灯在不同高度折向沙发，玻璃之下的浅碗包住灯座。
  for (const [x, y, z, r] of [[0.205,1.685,0.097,0.176],[-0.15,1.389,0.042,0.129]]) {
    const seat = y - 0.855 * r
    f.pipe(bronze, [[0, 1.14, 0], [x*0.22, 1.188, z*0.22], [x*0.87, seat-0.086, z*0.87], [x, seat-0.042, z], [x, seat, z]], 0.009)
    f.lathe(bronze, [x,seat,z], [[0.012,-0.058],[0.016,-0.055],[0.016,-0.038],[r*0.24,-0.02],[r*0.46,0.003],[r*0.47,0.01],[0,0.01]])
    f.put(glass, globe(r), [x,y,z])
  }
  f.pipe(m.iron, [[0,0.022,0.174],[-0.033,0.004,0.231],[-0.068,0.004,0.266],[-0.082,0.005,0.295],
    [-0.084,0.019,0.328],[-0.062,0.022,0.429],[0.082,0.022,0.81]], 0.0034)
  return { parts: f.bake(), glass }
}

export function ReadingLamp() {
  const { parts, glass } = useMemo(buildLamp, [])
  const toggle = useAmbienceStore((s) => s.toggleFloorLamp)
  useFrame(() => { glass.emissiveIntensity = readingLight.power * 2.25 })
  return (
    <InteractiveSpot spot={SPOTS.floorLamp} onTrigger={toggle} firefly={false}
      hit={{ position: SPOTS.floorLamp.position, size: [0.66,0.52,0.32] }}>
      <group position={[1.76,0,-1.91]}>
        {parts.map(({material,geometry}) =>
          <mesh key={material.uuid} material={material} geometry={geometry}
            castShadow={!material.transparent} receiveShadow={!material.transparent} />)}
      </group>
    </InteractiveSpot>
  )
}
