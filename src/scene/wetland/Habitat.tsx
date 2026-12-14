import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng } from '../../textures/canvasKit'
import { FIR_VARIANTS, habitatGeometry } from './habitatGeometry'
import { trip as lake } from '../voyages/trip'

/** 用六棵有不同枝距与下垂角度的云杉制作单通道林冠遮罩，倒影也可使用 mipmap。 */
function firMask() {
  const rng = createRng(1225)
  const cell = 128, height = 256, width = cell * FIR_VARIANTS
  const pixels = new Uint8Array(width * height)
  const paint = (x: number, y: number, radius: number, ink: number) => {
    for (let j = Math.ceil(y - radius); j <= Math.floor(y + radius); j++) {
      for (let i = Math.ceil(x - radius); i <= Math.floor(x + radius); i++) {
        if (j < 0 || j >= height || (i - x) ** 2 + (j - y) ** 2 > radius ** 2) continue
        const index = j * width + i
        pixels[index] = Math.max(pixels[index], ink)
      }
    }
  }
  for (let tree = 0; tree < FIR_VARIANTS; tree++) {
    const center = cell * (tree + 0.5)
    const lift = 0.045 + 0.15 * rng()
    const slope = 0.24 + 0.42 * rng()
    for (let j = 0; j < height - 2; j++) {
      const t = j / height
      const trunk = center + Math.sin(t * 7.3 + tree) * 1.3
      paint(trunk, j, 2.4 - 1.46 * t, 176)
      if (t < lift || rng() > 0.49) continue
      const side = rng() < 0.5 ? 1 : -1
      const length = 1 + 51 * (0.4 + 0.6 * rng()) * (1 - t) ** (0.58 + 0.29 * rng())
      const fall = (slope - t * 0.63 + 0.29 * rng()) * length
      for (let k = 0; k < length; k++) {
        const f = k / length
        const x = trunk + k * side
        const y = j - fall * f + 5 * f ** 4
        paint(x, y, 1.18, 164)
        const tuft = (1.9 + 9 * rng()) * (1.11 - 0.57 * f)
        const ink = 135 + 100 * rng()
        for (let m = 0; m < tuft; m++) {
          paint(x + side * 0.35 * m, y + m * (t - 0.87), 1.45 - 0.62 * m / tuft, ink)
        }
      }
    }
  }
  const map = new THREE.DataTexture(pixels, width, height, THREE.RedFormat)
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const VERT = /* glsl */ `
  attribute vec3 aInk;
  uniform float uTime;
  varying vec3 vInk, vWorld;
  varying vec2 vUV;

  void main() {
    vec3 p = position;
    #ifdef MARSH
      float wind = 0.043 * sin(uTime * 1.32 + uv.y)
        + 0.017 * sin(2.4 * uTime - uv.y * 2.2) + 0.029;
      p.xz += uv.x * vec2(wind, 0.56 * wind);
      p.y -= uv.x * wind * wind * 0.5;
    #endif
    vWorld = p;
    vInk = aInk;
    vUV = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const NOISE = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float field(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
      mix(hash(i + vec2(0, 1)), hash(i + vec2(1)), f.x), f.y);
  }
`

const FRAG = /* glsl */ `
  uniform sampler2D uPines;
  varying vec3 vInk, vWorld;
  varying vec2 vUV;
  ${NOISE}
  void main() {
    vec3 c = vInk;
    float d = length(cameraPosition.xz - vWorld.xz);
    #ifdef FOREST
      float branch = texture2D(uPines, vUV).r;
      if (branch < 0.27) discard;
      c *= 0.49 + branch * 0.66;
    #elif defined(MARSH)
      // 叶缘透出一线冷光，水面处保留深色倒影衔接。
      c *= 0.53 + 0.47 * smoothstep(0.0, 0.21, vWorld.y);
      c.b += c.g * 0.16;
    #else
      vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
      if (n.y < 0.0) n = -n;
      vec3 light = normalize(vec3(-0.45, 0.34, -0.82));
      vec2 p = vWorld.xz + vWorld.y * vec2(0.32, 0.56);
      float grain = 0.58 * field(p * 24.0) + 0.42 * field(p * 98.0);
      float wet = 1.0 - smoothstep(0.012, 0.096, vWorld.y);
      c *= (0.56 + 0.7 * grain) * (0.51 + 0.96 * max(0.0, dot(n, light)));
      vec3 eye = normalize(cameraPosition - vWorld);
      float sparkle = pow(max(0.0, dot(n, normalize(eye + light))), 24.0);
      c += vec3(0.082, 0.23, 0.29) * sparkle * (0.28 + wet) * grain;
    #endif
    float depth = smoothstep(9.0, 59.0, d);
    float bank = exp(-vWorld.y * 0.93) * smoothstep(10.0, 42.0, d);
    c += vec3(0.009, 0.024, 0.043) * depth;
    c += vec3(0.016, 0.039, 0.056) * bank;
    gl_FragColor = vec4(c, 1.0);
  }
`

const MIST_VERT = /* glsl */ `
  varying vec3 vP;
  void main() {
    vP = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
  }
`
const MIST_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vP;
  ${NOISE}
  void main() {
    vec2 drift = vP.xz * 0.24 - vec2(0.037, 0.016) * uTime;
    float y = vP.y - 0.76 * field(drift);
    vec2 uv = drift + vec2(0.42, 1.23) * y;
    float haze = 0.66 * field(uv) + 0.23 * field(uv * 2.61) + 0.11 * field(uv * 6.1);
    float opacity = smoothstep(0.28, 0.81, haze) * exp(-2.95 * y * y);
    gl_FragColor = vec4(0.104, 0.199, 0.234, opacity * 0.23);
  }
`

// 再次走到窗前时沿用静态网格和林冠数据，只重新上传显存。
let marsh: ReturnType<typeof habitatGeometry> | undefined
let crowns: THREE.DataTexture | undefined

export function Habitat() {
  const { bed, leaves, pines } = marsh ??= habitatGeometry()
  const mask = useMemo(() => ({ uPines: { value: crowns ??= firMask() } }), [])
  const wind = useMemo(() => ({ uTime: { value: 0 } }), [])
  const reeds = useRef<THREE.ShaderMaterial>(null)
  const mist = useRef<THREE.ShaderMaterial>(null)
  useEffect(() => () => {
    bed.dispose()
    leaves.dispose()
    pines.dispose()
    mask.uPines.value.dispose()
  }, [bed, leaves, pines, mask])
  useFrame(() => {
    if (reeds.current) reeds.current.uniforms.uTime.value = lake.time
    if (mist.current) mist.current.uniforms.uTime.value = lake.time
  })
  return (
    <group>
      <mesh geometry={bed}>
        <shaderMaterial vertexShader={VERT} fragmentShader={FRAG} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={leaves}>
        <shaderMaterial ref={reeds} vertexShader={VERT} fragmentShader={FRAG} side={THREE.DoubleSide}
          defines={{ MARSH: 1 }} uniforms={wind} />
      </mesh>
      <mesh geometry={pines}>
        <shaderMaterial vertexShader={VERT} fragmentShader={FRAG} side={THREE.DoubleSide}
          defines={{ FOREST: 1 }} uniforms={mask} />
      </mesh>
      <mesh position={[0, 1.25, 1]} renderOrder={2}>
        <cylinderGeometry args={[16.8, 16.8, 2.5, 80, 1, true]} />
        <shaderMaterial ref={mist} vertexShader={MIST_VERT} fragmentShader={MIST_FRAG}
          side={THREE.BackSide} transparent depthWrite={false} uniforms={wind} />
      </mesh>
    </group>
  )
}
