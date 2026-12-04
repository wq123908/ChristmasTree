import { useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { getMaterials } from './materials'
import { getTextures } from './assets'
import { worldUVPlane } from './geo'
import { ROOM } from './layout'
import { WBox, WBoxFromTo } from './WBox'

export const WINDOWS = {
  small: { x0: -3.5, x1: -2.3, y0: 1.15, y1: 2.25, cols: 2, rows: 2 },
  big: { x0: 0.4, x1: 3.6, y0: 0.25, y1: 2.95, cols: 4, rows: 4 },
} as const

const WALL_TILE = 2.6
const FLOOR_TILE = 2.4
const HX = ROOM.halfX
const HZ = ROOM.halfZ
const H = ROOM.height
const W = ROOM.wall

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
    float alpha = frost * 0.4 + fres * 0.2 + streak + 0.02;
    gl_FragColor = vec4(col, alpha);
  }
`

function WindowFrame({
  x0,
  x1,
  y0,
  y1,
  cols,
  rows,
}: {
  x0: number
  x1: number
  y0: number
  y1: number
  cols: number
  rows: number
}) {
  const m = getMaterials()
  const z = -HZ - W / 2
  const frame = 0.07
  const depth = 0.18
  const mullion = 0.035
  const w = x1 - x0
  const h = y1 - y0
  // 窗框略压进洞口，避免与墙体切面共面产生闪烁
  const inset = 0.012
  const glassMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GLASS_VERT,
        fragmentShader: GLASS_FRAG,
        uniforms: { uAspect: { value: w / h } },
        transparent: true,
        depthWrite: false,
      }),
    [w, h],
  )

  return (
    <group>
      {/* 外框 */}
      <WBox size={[w + frame * 2, frame, depth]} position={[(x0 + x1) / 2, y1 + frame / 2 - inset, z]} material={m.wood} cast />
      <WBox size={[w + frame * 2, frame, depth]} position={[(x0 + x1) / 2, y0 - frame / 2 + inset, z]} material={m.wood} cast />
      <WBox size={[frame, h, depth]} position={[x0 - frame / 2 + inset, (y0 + y1) / 2, z]} material={m.wood} cast />
      <WBox size={[frame, h, depth]} position={[x1 + frame / 2 - inset, (y0 + y1) / 2, z]} material={m.wood} cast />
      {/* 木格 */}
      {Array.from({ length: cols - 1 }, (_, i) => (
        <WBox
          key={`v${i}`}
          size={[mullion, h, 0.06]}
          position={[x0 + (w * (i + 1)) / cols, (y0 + y1) / 2, z]}
          material={m.wood}
          cast
        />
      ))}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <WBox
          key={`h${i}`}
          size={[w, mullion, 0.06]}
          position={[(x0 + x1) / 2, y0 + (h * (i + 1)) / rows, z]}
          material={m.wood}
          cast
        />
      ))}
      {/* 玻璃：微弱反光 + 边缘霜雾 */}
      <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, z]} material={glassMaterial} renderOrder={2}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  )
}

/** 房间外壳：反射地板、墙、天花板、踢脚线与两扇木格窗 */
export function Room() {
  const m = getMaterials()
  const t = getTextures()
  const zBack = -HZ - W / 2
  const zFront = HZ + W / 2
  const floorGeometry = useMemo(() => worldUVPlane(HX * 2 + W * 2, HZ * 2 + W * 2, FLOOR_TILE), [])

  return (
    <group>
      {/* 地板：带细腻木纹与柔和倒影的反射地面，能隐约映出圣诞树灯火、壁炉火光与窗外极光 */}
      <mesh geometry={floorGeometry} receiveShadow>
        <MeshReflectorMaterial
          blur={[260, 90]}
          resolution={768}
          mixBlur={0.9}
          mixStrength={10}
          roughness={0.9}
          depthScale={1.1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#b9a58f"
          metalness={0.06}
          mirror={0.26}
          map={t.floor.map}
          roughnessMap={t.floor.roughnessMap}
          bumpMap={t.floor.bumpMap}
          bumpScale={1.2}
        />
      </mesh>
      <WBoxFromTo from={[-HX - W, H, -HZ - W]} to={[HX + W, H + 0.1, HZ + W]} material={m.ceiling} tile={3.2} cast />

      {/* 左右墙 */}
      <WBoxFromTo from={[-HX - W, 0, -HZ]} to={[-HX, H, HZ]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[HX, 0, -HZ]} to={[HX + W, H, HZ]} material={m.wall} tile={WALL_TILE} cast />

      {/* 后墙：围绕两扇窗拆分 */}
      <WBoxFromTo from={[-HX - W, 0, zBack - W / 2]} to={[WINDOWS.small.x0, H, zBack + W / 2]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[WINDOWS.small.x0, 0, zBack - W / 2]} to={[WINDOWS.small.x1, WINDOWS.small.y0, zBack + W / 2]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[WINDOWS.small.x0, WINDOWS.small.y1, zBack - W / 2]} to={[WINDOWS.small.x1, H, zBack + W / 2]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[WINDOWS.small.x1, 0, zBack - W / 2]} to={[WINDOWS.big.x0, H, zBack + W / 2]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[WINDOWS.big.x0, 0, zBack - W / 2]} to={[WINDOWS.big.x1, WINDOWS.big.y0, zBack + W / 2]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[WINDOWS.big.x0, WINDOWS.big.y1, zBack - W / 2]} to={[WINDOWS.big.x1, H, zBack + W / 2]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[WINDOWS.big.x1, 0, zBack - W / 2]} to={[HX + W, H, zBack + W / 2]} material={m.wall} tile={WALL_TILE} cast />

      {/* 前墙：围绕门洞拆分 */}
      <WBoxFromTo from={[-HX - W, 0, zFront - W / 2]} to={[-0.5, H, zFront + W / 2]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[0.5, 0, zFront - W / 2]} to={[HX + W, H, zFront + W / 2]} material={m.wall} tile={WALL_TILE} cast />
      <WBoxFromTo from={[-0.5, 2.15, zFront - W / 2]} to={[0.5, H, zFront + W / 2]} material={m.wall} tile={WALL_TILE} cast />

      {/* 踢脚线 */}
      <WBoxFromTo from={[-HX, 0, -HZ]} to={[-HX + 0.022, 0.12, HZ]} material={m.woodWhite} />
      <WBoxFromTo from={[HX - 0.022, 0, -HZ]} to={[HX, 0.12, HZ]} material={m.woodWhite} />
      <WBoxFromTo from={[-HX, 0, -HZ]} to={[HX, 0.12, -HZ + 0.022]} material={m.woodWhite} />
      <WBoxFromTo from={[-HX, 0, HZ - 0.022]} to={[-0.56, 0.12, HZ]} material={m.woodWhite} />
      <WBoxFromTo from={[0.56, 0, HZ - 0.022]} to={[HX, 0.12, HZ]} material={m.woodWhite} />

      {/* 窗 */}
      <WindowFrame {...WINDOWS.small} />
      <WindowFrame {...WINDOWS.big} />
      {/* 小窗窗台板 */}
      <WBox size={[1.36, 0.04, 0.22]} position={[-2.9, WINDOWS.small.y0 - 0.09, -HZ + 0.06]} material={m.woodLight} cast />
    </group>
  )
}
