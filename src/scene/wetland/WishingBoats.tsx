import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { boatPosition } from './journey'
import { trip as lake } from '../voyages/trip'

type Point = [number, number, number]

// 一张象牙色折纸。相邻三角面保留各自的亮度，让折痕在镜中也能辨认。
function paperBoat() {
  const positions: number[] = []
  const folds: number[] = []
  function face(a: Point, b: Point, c: Point, light: number) {
    positions.push(...a, ...b, ...c)
    folds.push(light, light, light)
  }
  for (const side of [-1, 1]) {
    const rim: Point = [0, 0.082, side * 0.104]
    const seam: Point = [0, -0.004, side * 0.047]
    for (const end of [-1, 1]) {
      const bow: Point = [0.287 * end, 0.136, 0]
      const corner: Point = [0.165 * end, -0.004, 0.032 * side]
      const crease: Point = [0.122 * end, 0.089, 0.079 * side]
      face(seam, rim, corner, 0.69)
      face(corner, rim, crease, 0.78)
      face(corner, crease, bow, end === side ? 0.56 : 0.9)
      face(corner, bow, [0.165 * end, -0.004, 0], 0.52)
      // 纸船内底稍高于水线，让灯座落在纸面上。
      const base: Point = [0, 0.016, side * 0.057]
      const baseEnd: Point = [0.159 * end, 0.016, side * 0.044]
      face(base, baseEnd, [0, 0.016, 0], 0.47)
      face(baseEnd, [0, 0.016, 0], [0.188 * end, 0.016, 0], 0.44)
      const lip: Point = [0.122 * end, 0.086, 0.07 * side]
      face(rim, crease, lip, 1.4)
      face(crease, bow, lip, 1.3)
      face(rim, lip, [0, 0.078, 0.096 * side], 1.18)
    }
    // 船心两片竖起的折角，旁边留一小块放灯的位置。
    const peak: Point = [-0.047, 0.191, -0.014]
    const fold: Point = [-0.05, 0.017, side * 0.044]
    face(peak, [-0.178, 0.02, 0], fold, 0.84)
    face(peak, fold, [0.046, 0.021, 0], 0.42)
  }

  // 茶蜡杯和偏向一侧的磨砂灯芯。负数记录它们各自的发光强度。
  const profile = [[0.027, 0], [0.027, 0.059], [0.01, 0.06], [0.012, 0.092], [0.007, 0.116], [0, 0.132]]
  const emission = [-0.23, -0.61, -2.8, -5.4, -3.6]
  const ring = (i: number, a: number): Point => {
    const [r, h] = profile[i]
    return [0.068 + r * Math.cos(a) + Math.max(0, h - 0.104) * 0.26, h, 0.014 + r * Math.sin(a)]
  }
  for (let i = 0; i < emission.length; i++) {
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8, b = (j + 1) * Math.PI / 8
      face(ring(i, a), ring(i, b), ring(i + 1, a), emission[i])
      if (i < emission.length - 1) face(ring(i + 1, a), ring(i, b), ring(i + 1, b), emission[i])
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('aFold', new THREE.Float32BufferAttribute(folds, 1))
  return g
}

const VERT = /* glsl */ `
  attribute float aFold;
  varying float vFold;
  varying vec3 vPaper;
  void main() {
    vPaper = position;
    vFold = aFold;
    vec4 local = vec4(position, 1.);
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * local;
  }
`

const FRAG = /* glsl */ `
  varying float vFold;
  varying vec3 vPaper;
  uniform float uGlow;
  float stroke(vec2 p, vec2 a, vec2 b) {
    vec2 d = b - a;
    return length(p - a - d * clamp(dot(p - a,d) / dot(d,d), 0., 1.));
  }
  void main() {
    vec3 warm = vec3(1., 0.40, 0.075);
    vec3 c = -vFold * warm * uGlow;
    if (vFold > 0.) {
      vec3 d = vPaper - vec3(0.068, 0.096, 0.014);
      float transmission = 0.011 / (0.006 + dot(d,d));
      c = vFold * (vec3(0.43, 0.47, 0.49) + uGlow * warm * transmission);
      // 金笔一笔画成的小星星，笔画边缘按屏幕像素过滤。
      vec2 p = (vPaper.xy - vec2(-0.034, 0.049)) / 0.030;
      vec2 a = vec2(-0.11,0.9), b = vec2(0.62,-0.74), e = vec2(-0.92,0.26);
      vec2 f = vec2(0.96,0.33), g = vec2(-0.5,-0.77);
      float line = min(min(stroke(p,a,b),stroke(p,b,e)),min(stroke(p,e,f),min(stroke(p,f,g),stroke(p,g,a))));
      float aa = max(0.02, 0.52 * fwidth(line));
      float gold = (1. - smoothstep(0.082 - aa,0.082 + aa,line)) * step(0.049, abs(vPaper.z));
      c = mix(c, vec3(0.65, 0.26, 0.018) * uGlow, gold);
    }
    gl_FragColor = vec4(c, 1.);
  }
`
const GLOW_VERT = /* glsl */ `
  varying vec2 vUV;
  void main() {
    vUV = uv * 2. - 1.;
    vec4 center = modelViewMatrix * instanceMatrix * vec4(0.070, 0.108, 0.014, 1.);
    center.xy += position.xy;
    gl_Position = projectionMatrix * center;
  }
`
const GLOW_FRAG = /* glsl */ `
  varying vec2 vUV;
  uniform float uGlow;
  void main() {
    float r = dot(vUV,vUV);
    float light = 0.27 * exp(-6.5*r) + 1.85 * exp(-110.*r);
    gl_FragColor = vec4(vec3(1., 0.42, 0.088) * uGlow * light, 1.);
  }
`

type Pair = THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>

export function WishingBoats() {
  const hulls = useRef<Pair>(null)
  const lamps = useRef<Pair>(null)
  const paper = useMemo(paperBoat, [])
  const pose = useMemo(() => new THREE.Object3D(), [])
  const uniforms = useMemo(() => ({ uGlow: { value: 1 } }), [])
  useEffect(() => () => paper.dispose(), [paper])
  useFrame(() => {
    if (!hulls.current || !lamps.current) return
    const t = lake.time, age = Math.max(0, t - lake.pulse)
    const pulse = (1 - Math.exp(-8 * age)) * Math.exp(-0.87 * age)
    const glow = 1 + 0.041 * Math.sin(3.2 * t) + 0.019 * Math.cos(7.7 * t) + 1.3 * pulse
    for (let i = 0; i < 2; i++) {
      const phase = t * 0.68 + i * 2.6
      boatPosition(pose.position, i, t)
      pose.rotation.set(0.034 * Math.cos(phase), (i ? -0.38 : 0.19) + 0.09 * Math.sin(phase * 0.64), 0.019 * Math.sin(phase * 1.7))
      pose.scale.setScalar(i ? 0.91 : 1)
      pose.updateMatrix()
      hulls.current.setMatrixAt(i, pose.matrix)
      lamps.current.setMatrixAt(i, pose.matrix)
    }
    for (const pair of [hulls.current, lamps.current]) {
      pair.instanceMatrix.needsUpdate = true
      pair.material.uniforms.uGlow.value = glow
    }
  })
  return (
    <group>
      <instancedMesh ref={hulls} args={[paper, undefined, 2]} frustumCulled={false}>
        <shaderMaterial vertexShader={VERT} fragmentShader={FRAG} uniforms={uniforms} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={lamps} args={[undefined, undefined, 2]} frustumCulled={false} renderOrder={6}>
        <planeGeometry args={[0.54, 0.54]} />
        <shaderMaterial vertexShader={GLOW_VERT} fragmentShader={GLOW_FRAG} uniforms={uniforms}
          transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </instancedMesh>
    </group>
  )
}

/** 带回家的同一盏小船灯，留在窗台坐垫上。 */
export function BoatSouvenir({ onSelect }: { onSelect: () => void }) {
  const geometry = useMemo(paperBoat, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <group position={[1.79, .554, -3.18]} rotation-y={-.32} scale={.54} userData={{ onSelect, souvenir: 'wetland' }}>
      <mesh geometry={geometry} castShadow>
        <shaderMaterial vertexShader={VERT} fragmentShader={FRAG} uniforms={{ uGlow: { value: .82 } }} side={THREE.DoubleSide} />
      </mesh>
      <mesh position-y={.1}>
        <boxGeometry args={[.65, .25, .32]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}
