import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng } from '../textures/canvasKit'
import { galaxyMorph } from './galaxyState'
import { DUST_RIPPLE, dustPointer } from './starfield'

const SPAN = 17.6
const TILT = 1.55
const DUST_COUNT = 6200

// 桥身与流光共用拱线。左右两端向中间铺开，桥心向观察者弯出一段。
const ARCH = /* glsl */ `
  uniform float uTime;
  uniform float uDraw;
  vec3 arch(float t) {
    float x = t * 2.0 - 1.0;
    float h = 1.0 - x * x;
    return vec3(${SPAN} * x, 6.35 * h - ${TILT} * x, 3.8 * h);
  }

  float reveal(float t) {
    float distanceAlong = 1.0 - abs(2.0 * t - 1.0);
    return smoothstep(distanceAlong, distanceAlong + 0.22, 1.22 * uDraw);
  }

  float wave(float t) {
    float d = abs(t - 0.5) * 2.0;
    float phase = fract(0.095 * uTime);
    float front = (1.0 - d) - phase * 1.45;
    return exp(-68.0 * front * front);
  }

  vec3 bridgeColor(float t) {
    vec3 pearl = vec3(1.0, 0.64, 0.36);
    vec3 vega = vec3(0.27, 0.59, 1.0);
    vec3 altair = vec3(1.0, 0.44, 0.14);
    vec3 col = mix(vega, pearl, smoothstep(0.05, 0.54, t));
    return mix(col, altair, smoothstep(0.52, 0.98, t));
  }
`

const SILK_VERT = /* glsl */ `
  ${ARCH}
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = arch(uv.x);
    p.y += 6.0 * (uv.y - 0.5);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const SILK_FRAG = /* glsl */ `
  ${ARCH}
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    float t = vUv.x;
    float y = vUv.y - 0.5;
    float envelope = sin(t * 3.14159265);
    float width = 0.35 + 0.65 * envelope;
    float glow = 0.072 * exp(-abs(y) * 11.0 / width);
    float strands = 0.0;
    for (int i = 0; i < 5; i++) {
      float k = float(i);
      float drift = sin(t * (8.0 + k) + k * 2.4 + uTime * 0.23);
      float offset = envelope * (0.022 + 0.025 * k) * drift;
      float d = abs(y - offset);
      float w = max(0.002, 0.56 * fwidth(y - offset));
      strands += (0.24 * exp(-d / w) + 0.055 * exp(-d * 62.0))
        * (0.6 + 0.4 * sin(23.0 * t - 1.2 * k + uTime * 0.46));
    }
    float a = (glow + strands) * reveal(t) * uFade;
    vec3 light = bridgeColor(t) * (1.0 + 2.2 * wave(t));
    gl_FragColor = vec4(light, min(1.0, a));
  }
`

const DUST_VERT = /* glsl */ `
  ${ARCH}
  ${DUST_RIPPLE}
  uniform float uPixels;
  uniform float uFade;
  attribute vec2 aSeed;
  varying vec3 vColor;
  varying float vLight;
  varying float vSpark;
  void main() {
    // position.x 记录从各自桥头到中心的起始路程，y/z 是桥面周围的散布。
    float side = sign(position.x);
    float s = fract(abs(position.x) + uTime * (0.016 + 0.036 * aSeed.x));
    float t = 0.5 + side * (0.5 - 0.519 * s);
    float phase = aSeed.x * 37.0 + 0.54 * uTime;
    float spread = 0.25 + 0.75 * sin(t * 3.14159265);
    vec3 p = arch(t);
    p.y += spread * (position.y + 0.32 * sin(t * 16.0 + phase));
    p.z += spread * (position.z + 0.43 * cos(t * 11.0 + phase));
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    float push = ripple(clip, 0.58);
    gl_Position = clip;
    float twinkle = 0.68 + 0.32 * sin(phase * 3.0 + t * 30.0);
    float spark = pow(aSeed.y, 14.0);
    vSpark = spark;
    float size = 2.1 + 1.6 * aSeed.y + 10.0 * spark;
    gl_PointSize = max(1.45, size * uPixels * (0.82 + 0.18 * twinkle) * (1.0 + push));
    vColor = mix(bridgeColor(t), vec3(1.0, 0.93, 0.83), 0.42 * spark);
    vColor *= 1.0 + 1.4 * wave(t) + 1.5 * push + spark;
    float cycle = smoothstep(0.0, 0.028, s) * (1.0 - smoothstep(0.928, 1.0, s));
    vLight = (0.32 + 0.69 * spark) * twinkle * reveal(t) * cycle * uFade;
  }
`

const DUST_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vLight;
  varying float vSpark;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(p, p);
    float glow = exp(-r2 * (5.8 + 22.0 * vSpark)) + 0.10 * exp(-4.0 * r2);
    float spikes = exp(-min(abs(p.x), abs(p.y)) * 28.0 - r2 * 4.0);
    gl_FragColor = vec4(vColor, (glow + 0.55 * vSpark * spikes) * vLight);
  }
`

function bridgeDust() {
  const rng = createRng(77001)
  const points = new Float32Array(DUST_COUNT * 3)
  const seeds = new Float32Array(DUST_COUNT * 2)
  for (let i = 0; i < DUST_COUNT; i++) {
    const width = 0.32 + 3.6 * rng() ** 3
    points[i * 3] = (i % 2 ? 1 : -1) * rng()
    points[i * 3 + 1] = (rng() + rng() + rng() - 1.5) * width
    points[i * 3 + 2] = (rng() - 0.5) * 1.6 * width
    seeds[i * 2] = rng()
    seeds[i * 2 + 1] = rng()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3))
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 2))
  return geometry
}

// 长尾与肩部沿 x 轴展开，双翼沿 z 轴展开。四只喜鹊共用轮廓，各自振翅和侧倾。
function magpieFlock() {
  const positions: number[] = []
  const indices: number[] = []
  function strip(rows: number[][]) {
    const start = positions.length / 3
    rows.forEach((row, i) => {
      positions.push(...row)
      const n = start + 2 * i
      if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
    })
  }
  // 喙、头、胸、尾羽
  strip([
    [0.55, 0.10, 0,  0.55, 0.10, 0],
    [0.39, 0.13, 0,  0.39, 0.06, 0],
    [0.31, 0.19, 0,  0.31, 0.00, 0],
    [0.22, 0.18, 0,  0.22, -0.07, 0],
    [0.10, 0.12, 0,  0.10, -0.11, 0],
    [-0.22, 0.09, 0, -0.22, -0.08, 0],
    [-0.48, 0.03, 0, -0.48, -0.04, 0],
    [-0.98, 0.06, 0, -0.98, -0.04, 0],
    [-1.29, 0.12, 0, -1.29, 0.07, 0],
  ])
  for (const side of [-1, 1]) {
    strip([
      [0.17, 0.03, 0, -0.28, 0, 0],
      [0.23, 0.08, 0.32 * side, -0.33, 0.03, 0.32 * side],
      [0.17, 0.08, 0.57 * side, -0.31, 0.04, 0.57 * side],
      [0.03, 0.07, 0.76 * side, -0.37, 0, 0.76 * side],
      [-0.19, 0.03, 0.94 * side, -0.46, 0, 0.94 * side],
      [-0.58, 0, 1.09 * side, -0.52, 0, 1.03 * side],
    ])
  }
  const flock = new THREE.InstancedBufferGeometry()
  flock.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  flock.setIndex(indices)
  flock.instanceCount = 4
  return flock
}

const BIRD_VERT = /* glsl */ `
  ${ARCH}
  uniform float uFade;
  uniform float uScale;
  varying vec4 vLight;
  void main() {
    float id = float(gl_InstanceID);
    float dir = mod(id, 2.0) * 2.0 - 1.0;
    float lead = step(id, 1.0);
    float s = fract(uTime * 0.058 + lead * 0.082);
    float t = 0.5 + (s - 0.5) * dir;
    float flight = sin(s * 3.14159);
    vec3 center = arch(t);
    center.y += flight * (1.65 + lead * 0.72 + dir * 0.64 + 0.23 * sin(17.0 * s + id));
    center.z += dir * 1.65 + lead;
    vec3 p = position;
    float span = abs(p.z);
    float beat = uTime * (6.4 + id * 0.21) + id * 5.0;
    float angle = 0.24 + 0.78 * sin(beat - span * 0.78) + sign(p.z) * (0.62 + 0.24 * cos(beat * 0.35));
    p.y += span * sin(angle);
    p.z *= cos(angle);
    p.y += p.x * (-dir * (12.7 * (t * 2.0 - 1.0) + ${TILT}) / ${SPAN});
    p.x *= dir;
    p *= (0.63 + lead * 0.32) * sqrt(uScale) / vec3(uScale, 0.56 + 0.44 * uScale, uScale);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(center + p, 1.0);
    vec3 tint = mix(vec3(1.0, 0.58, 0.29), vec3(0.46, 0.73, 1.0), step(0.0, dir));
    float alpha = smoothstep(0.0, 0.34, flight) * uDraw * uFade;
    vLight = vec4(tint * (1.8 - span * 1.32), alpha * (0.56 + lead * 0.36));
  }
`

const BIRD_FRAG = /* glsl */ `
  varying vec4 vLight;
  void main() {
    gl_FragColor = vLight;
  }
`

// 天琴座的四边形与河鼓三星，坐标相对于桥心，端点与拱线完全重合。
const STARS = [
  [-SPAN, TILT, 0], [-19.4, -0.45, -0.4], [-21.8, -0.9, -1.1],
  [-22.7, -3.6, -1.0], [-20.2, -3.1, -0.8],
  [SPAN, -TILT, 0], [15.4, -3.9, -0.1], [20.1, 0.45, -0.6],
]
const STAR_POSITIONS = new Float32Array(STARS.flat())
const THREADS = new Float32Array([0, 1, 1, 2, 2, 3, 3, 4, 4, 1, 6, 5, 5, 7].flatMap((i) => STARS[i]))

const STAR_VERT = /* glsl */ `
  uniform float uPixels;
  uniform float uTime;
  varying float vMain;
  varying vec3 vLight;
  void main() {
    vMain = 1.0 - step(0.01, abs(position.z));
    vec3 tint = position.x < 0.0 ? vec3(0.23, 0.56, 1.0) : vec3(1.0, 0.44, 0.12);
    vLight = tint * (0.92 + 0.08 * sin(1.5 * uTime + position.x));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = mix(19.0, 180.0, vMain) * uPixels;
  }
`

const STAR_FRAG = /* glsl */ `
  uniform float uFade;
  varying float vMain;
  varying vec3 vLight;
  void main() {
    vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
    float r = length(p);
    float core = exp(-r * r * mix(48.0, 380.0, vMain));
    float aura = exp(-r * 6.0) * 0.46 + exp(-r * 17.0) * 1.65;
    float rays = exp(-min(p.x,p.y) * (64.0 + 160.0 * r)) * exp(-r * 3.5);
    rays += 0.44 * exp(-abs(p.x - p.y) * 96.0 - r * 7.2);
    vec3 col = vLight * (aura + 2.6 * rays) + vec3(3.5) * core;
    gl_FragColor = vec4(col, uFade * (1.0 - smoothstep(0.68, 1.0, r)));
  }
`

const light = { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending } as const

/** 牛郎织女鹊桥，竖屏收拢跨度，保持两颗星与拱顶都在初始视野内。 */
export function MagpieBridge() {
  const group = useRef<THREE.Group>(null)
  const ribbon = useRef<THREE.ShaderMaterial>(null)
  const particles = useRef<THREE.ShaderMaterial>(null)
  const birds = useRef<THREE.ShaderMaterial>(null)
  const stars = useRef<THREE.ShaderMaterial>(null)
  const threads = useRef<THREE.LineBasicMaterial>(null)
  const flock = useMemo(magpieFlock, [])
  const dust = useMemo(bridgeDust, [])
  const draw = useRef(0)
  const time = useRef(0)
  const uniforms = useMemo(() => ({
    uScale: { value: 1 }, uFade: { value: 0 }, uDraw: { value: 0 }, uTime: { value: 0 },
    uPixels: { value: 1 }, uPointer: { value: new THREE.Vector3() },
  }), [])

  useEffect(() => () => {
    flock.dispose()
    dust.dispose()
  }, [flock, dust])

  useFrame(({ gl, size }, delta) => {
    if (!group.current) return
    const dt = Math.min(delta, 0.05)
    const fade = THREE.MathUtils.smoothstep(galaxyMorph.value, 0.74, 0.98)
    draw.current = Math.min(fade, draw.current + dt * 0.62)
    group.current.visible = fade > 0.001
    if (!group.current.visible) {
      time.current = 0
      return
    }

    const scale = Math.min(1, (size.width / size.height) * 0.72)
    group.current.scale.set(scale, 0.56 + 0.44 * scale, scale)
    dust.setDrawRange(0, Math.round(DUST_COUNT * (0.4 + 0.6 * scale)))
    const pixels = gl.getPixelRatio() * THREE.MathUtils.clamp(Math.min(size.width, size.height) / 800, 0.65, 1.45)
    time.current += dt
    for (const mat of [ribbon.current, particles.current, stars.current, birds.current]) {
      if (!mat) continue
      mat.uniforms.uTime.value = time.current
      mat.uniforms.uScale.value = scale
      mat.uniforms.uDraw.value = draw.current
      mat.uniforms.uFade.value = fade
      mat.uniforms.uPixels.value = pixels
      mat.uniforms.uPointer.value.copy(dustPointer)
    }
    if (threads.current) threads.current.opacity = 0.18 * fade
  })

  return (
    <group ref={group} position={[0, 4.4, -46]} visible={false}>
      <mesh renderOrder={3} frustumCulled={false}>
        <planeGeometry args={[1, 1, 144, 1]} />
        <shaderMaterial ref={ribbon} vertexShader={SILK_VERT} fragmentShader={SILK_FRAG}
          uniforms={uniforms} side={THREE.DoubleSide} {...light} />
      </mesh>
      <points geometry={dust} renderOrder={4} frustumCulled={false}>
        <shaderMaterial ref={particles} vertexShader={DUST_VERT} fragmentShader={DUST_FRAG}
          uniforms={uniforms} {...light} />
      </points>
      <mesh geometry={flock} frustumCulled={false} renderOrder={5}>
        <shaderMaterial ref={birds} vertexShader={BIRD_VERT} fragmentShader={BIRD_FRAG}
          uniforms={uniforms} side={THREE.DoubleSide} {...light} />
      </mesh>
      <lineSegments renderOrder={3}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[THREADS, 3]} />
        </bufferGeometry>
        <lineBasicMaterial ref={threads} color="#ffeada" {...light} />
      </lineSegments>
      <points renderOrder={5}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[STAR_POSITIONS, 3]} />
        </bufferGeometry>
        <shaderMaterial ref={stars} vertexShader={STAR_VERT} fragmentShader={STAR_FRAG}
          uniforms={uniforms} {...light} />
      </points>
    </group>
  )
}
