import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { doorways, gardenDoor, partitions, type Doorway, type Rect } from '../data/apartment'
import { attachIndirectLight } from './indirectLight'
import { moods, useAmbienceStore } from '../store/useAmbienceStore'
import { galaxyMorph } from './galaxyState'
import { arrival } from './arrival'
import { getMaterials } from './materials'
import { getTextures } from './assets'
import { worldUVBox } from './geo'
import { doorDistance } from './RoomContents'
import { ROOM } from './layout'
import { WBox } from './WBox'

const H = ROOM.height
const lintel = 2.54

const GLASS_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

/** 窗玻璃：极微弱的真实反光 + 边缘霜雾渐变 */
const GLASS_FRAG = /* glsl */ `
  uniform float uAspect;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.0;
      a *= 0.5;
    }
    return v;
  }
  void main() {
    vec2 e = min(vUv, 1.0 - vUv);
    float edge = min(e.x * uAspect, e.y);
    float frost = smoothstep(0.2, 0.0, edge) * (0.5 + 0.5 * fbm(vUv * vec2(uAspect, 1.0) * 16.0));
    float fres = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir))), 3.0);
    float streak = smoothstep(0.46, 0.5, fract((vUv.x * uAspect * 0.6 + vUv.y) * 0.5 + 0.25)) * 0.04;
    vec3 col = mix(vec3(0.5, 0.62, 0.95), vec3(0.88, 0.93, 1.0), frost);
    float alpha = frost * 0.23 + fres * 0.2 + streak + 0.02;
    gl_FragColor = vec4(col, alpha);
  }
`


/** 合并不动的硬装，房间数量不影响材质的绘制次数。 */
export function architecture() {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>()
  function box(material: THREE.Material, bounds: Rect, bottom: number, top: number, tile = 2.6) {
    const [x0, x1, z0, z1] = bounds
    const center: [number, number, number] = [(x0+x1)/2, (bottom+top)/2, (z0+z1)/2]
    const g = worldUVBox([Math.abs(x1-x0), top-bottom, Math.abs(z1-z0)], center, tile).translate(...center)
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material)!.push(g)
  }
  function finish() {
    return Array.from(batches, ([material, pieces]) => {
      const geometry = mergeGeometries(pieces)!
      pieces.forEach((g) => g.dispose())
      return { geometry, material }
    })
  }
  return { box, finish }
}

const sideWindows = [
  { x: -9, from: -6.6, to: -2.45, sill: 0.55 },
  { x: -9, from: -0.4, to: 2.4, sill: 0.55 },
  { x: 9, from: -6.9, to: -3.95, sill: 0.55 },
  { x: 9, from: -2.6, to: 0.4, sill: 1.14 },
  { x: 9, from: 1.65, to: 3.1, sill: 1.78 },
]
function buildShell() {
  const m = getMaterials()
  const { box, finish } = architecture()
  const floor = getTextures().floor
  const oak = new THREE.MeshStandardMaterial({
    map: floor.map, roughnessMap: floor.roughnessMap, bumpMap: floor.bumpMap,
    bumpScale: 0.003, color: '#f1e6d6', roughness: 0.78, envMapIntensity: 0.86,
  })
  const deck = new THREE.MeshStandardMaterial({ map: floor.map, roughness: 0.77, color: '#937669' })
  const limestone = new THREE.MeshStandardMaterial({ map: getTextures().wall.map, roughness: 0.34, color: '#d6c9bb' })
  box(oak, [-9, 9, -7.5, 3.5], -0.14, 0, 3.2)
  box(deck, [-4, 4, -7.5, -5.5], 0, 0.006, 2)
  box(limestone, [4, 9, -3.15, 3.5], 0, 0.006)
  for (let x = 4.8; x < 9; x += 0.8) box(m.stone, [x, x+0.003, -3.15, 3.5], 0.006, 0.007)
  for (let z = -2.35; z < 3.5; z += 0.8) box(m.stone, [4, 9, z, z+0.003], 0.006, 0.007)
  box(m.ceiling, [-9.1, 9.1, -7.6, 3.62], H, H+0.16)

  function wall(r: Rect) {
    box(m.wall, r, 0, H)
    const [a,b,c,d] = r
    box(m.wood, [a-0.014,b+0.014,c-0.014,d+0.014], 0, 0.085, 1.35)
  }
  wall([-9, -0.5, 3.5, 3.62])
  wall([0.5, 9, 3.5, 3.62])
  box(m.wall, [-0.5, 0.5, 3.5, 3.62], 2.15, H)
  wall([-9,-4,-7.62,-7.5])
  wall([4,9,-7.62,-7.5])
  for (const rect of partitions) {
    if (rect[2] !== -5.55) wall(rect)
  }
  for (const { x, from, to } of doorways) {
    const a = x < 0 ? x - 0.12 : x
    box(m.wall, [a, a+0.12, from, to], lintel, H)
    box(m.wood, [a-0.025,a+0.145,from-0.06,to+0.06], lintel-0.025, lintel+0.06)
    for (const z of [from, to]) {
      box(m.wood, [a-0.025,a+0.145,z-0.045,z+0.045], 0, lintel)
      box(m.brass, [a-0.027,a+0.147,z-0.004,z+0.004], 0, lintel)
    }
    box(m.brass, [a+0.053,a+0.067,from,to], 0, 0.009)
  }
  for (const x of [-9, 9]) {
    let start = -7.62
    const a = x < 0 ? x-0.12 : x
    for (const { from, to, sill } of sideWindows.filter((w) => w.x === x)) {
      wall([a, a+0.12, start, from])
      box(m.wall, [a, a+0.12, from, to], 0, sill)
      box(m.wall, [a, a+0.12, from, to], 2.95, H)
      for (const z of [from, (from+to)/2, to]) box(m.iron, [a-0.01,a+0.13,z-0.027,z+0.027], sill, 2.95)
      for (const y of [sill, 2.95]) box(m.iron, [a-0.015,a+0.135,from,to], y-0.03, y+0.03)
      box(m.wood, [a-0.08,a+0.2,from-0.05,to+0.05], sill-0.045, sill)
      start = to
    }
    wall([a, a+0.12, start, 3.62])
  }
  box(m.wall, [-4,4,-5.56,-5.44], 3.08, H)
  for (const x of [-3.97,-2.75,...gardenDoor,2.15,3.97]) {
    box(m.iron,[x-0.029,x+0.029,-5.555,-5.445],0,3.1)
    box(m.brass,[x-0.005,x+0.005,-5.445,-5.443],0,3.1)
  }
  box(m.iron,[-4,4,-5.56,-5.44],3.03,3.09)
  box(m.iron,[-4,4,-5.56,-5.44],0,0.015)
  for (const [x0,x1] of [[-4,gardenDoor[0]],[gardenDoor[1],4]]) {
    box(m.iron,[x0,x1,-5.56,-5.44],0,0.07)
  }
  const batches = finish()
  const indirect = attachIndirectLight(batches, m.ceiling, m.wall, [oak, deck, limestone])
  return { batches, indirect }
}

function Glass({ x, z, bottom, top, width, side=false }: {
  x: number; z: number; bottom: number; top: number; width: number; side?: boolean
}) {
  return (
    <mesh position={[x, (bottom+top)/2, z]} rotation-y={side ? Math.PI/2 : 0}>
      <planeGeometry args={[width, top-bottom]} />
      <shaderMaterial vertexShader={GLASS_VERT} fragmentShader={GLASS_FRAG} side={THREE.DoubleSide}
        uniforms={{ uAspect: { value: width/(top-bottom) } }} transparent depthWrite={false} />
    </mesh>
  )
}

function PocketDoor({ door }: { door: Doorway }) {
  const m = getMaterials()
  const leaf = useRef<THREE.Group>(null)
  const { x, from, to, zone } = door
  const direction = zone === 'kitchen' ? 1 : -1
  const width = to-from
  useFrame(({ camera }, dt) => {
    const distance = doorDistance(camera.position.x, camera.position.z, door)
    const slide = 1-THREE.MathUtils.smoothstep(distance, 0.8, 2.15)
    if (leaf.current) {
      const open = direction * width
      leaf.current.position.z = distance < 0.5 ? open : THREE.MathUtils.damp(leaf.current.position.z, slide * open, 9, dt)
    }
  })
  return (
    <group position={[x+Math.sign(x)*0.06,0,(from+to)/2]}>
      <group ref={leaf}>
        <WBox material={m.doorPanel} size={[0.05, lintel, width]} position={[0,lintel/2,0]} tile={1.65} />
        <WBox material={m.brass} size={[0.053, lintel, 0.009]} position={[0,lintel/2,direction*width*0.31]} />
        <WBox material={m.iron} size={[0.055, 0.36, 0.048]} position={[0,1.12,-direction*(width/2-0.14)]} />
        <WBox material={m.brass} size={[0.059, 0.32, 0.013]} position={[0,1.12,-direction*(width/2-0.14)]} />
      </group>
    </group>
  )
}

export function Room() {
  const { batches: shell, indirect } = useMemo(buildShell, [])
  useFrame((_,dt) => {
    const target = 1.65 * moods[useAmbienceStore.getState().mood].light * (1 - galaxyMorph.value) * (0.12 + 0.88 * arrival.cove)
    for (const mat of indirect) mat.lightMapIntensity = THREE.MathUtils.damp(mat.lightMapIntensity,target,4,dt)
  })
  return (
    <group>
      {shell.map(({ geometry, material }) => (
        <mesh key={material.uuid} geometry={geometry} material={material} castShadow receiveShadow />
      ))}
      {doorways.map((d) => <PocketDoor key={d.zone} door={d} />)}
      {sideWindows.map(({x, from, to, sill}) =>
        <Glass key={from} x={x} z={(from+to)/2} width={to-from} bottom={sill} top={2.95} side />
      )}
      <Glass x={-2.75} z={-5.5} width={2.5} bottom={0.07} top={3.03} />
      <Glass x={2.175} z={-5.5} width={3.65} bottom={0.07} top={3.03} />
    </group>
  )
}
