import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng } from '../textures/canvasKit'
import { galaxyMorph } from './galaxyState'
import { galacticFrame, onStarfield } from './starfield'

const STAR_COUNT = 13000

// 可平铺的三维噪声，直接按天球方向采样，转身和抬头时都没有贴图接缝。
function createNoiseVolume() {
  const rng = createRng(91603)
  const size = 64
  const data = new Uint8Array(size ** 3)
  for (let i = 0; i < data.length; i++) data[i] = rng() * 256
  const texture = new THREE.Data3DTexture(data, size, size, size)
  texture.format = THREE.RedFormat
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping
  texture.magFilter = texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

const SHELL_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = clip.xyww;
  }
`

const SHELL_FRAG = /* glsl */ `
  uniform vec3 uCenter;
  uniform vec3 uBand;
  uniform vec3 uPole;
  uniform float uFade;
  uniform highp sampler3D uNoise;
  varying vec3 vDir;

  float noiseAt(vec3 p) {
    return texture(uNoise, p / 64.0).r - 0.5;
  }

  float clouds(vec3 p) {
    float n = 0.0;
    float amplitude = 0.65;
    for (int i = 0; i < 6; i++) {
      n += noiseAt(p) * amplitude;
      p = p.yzx * 2.11 + vec3(5.7, 7.8, 21.5);
      amplitude *= 0.64;
    }
    return n;
  }

  void main() {
    vec3 dir = normalize(vDir);
    vec3 p = vec3(dot(dir, uBand), dot(dir, uPole), dot(dir, uCenter));
    vec3 warp = vec3(clouds(p * 4.0), clouds(p * 5.0 + 3.1), clouds(p * 3.0 - 4.0));
    vec3 q = p + 0.125 * warp;
    float cloud = clouds(q * vec3(6.0, 13.0, 7.0) + 8.0);
    float lace = clouds(q * vec3(17.0, 35.0, 20.0) - 3.5);
    float fine = clouds(q * 72.0);
    float filaments = cloud + 0.58 * lace + 0.32 * fine;
    float galactic = smoothstep(-0.1, 1.0, p.z);
    float width = 0.10 + 0.07 * galactic;
    float y = (q.y + cloud * 0.025) / width;
    float mantle = exp(-0.34 * y * y);
    float stream = exp(-1.6 * y * y);
    float wisps = smoothstep(-0.30, 0.52, filaments);
    float ridges = smoothstep(-0.08, 0.54, filaments);
    float rift = q.y + 0.026 * sin(11.0 * q.x) + 0.068 * lace;
    float dust = exp(-abs(rift) * 24.0) * smoothstep(-0.38, 0.17, -cloud + fine * 0.35);

    vec3 night = mix(vec3(0.0018, 0.0027, 0.013), vec3(0.008, 0.016, 0.053),
                     smoothstep(-0.55, 0.47, dir.y + 0.6 * warp.z));
    vec3 indigo = vec3(0.035, 0.031, 0.215);
    vec3 blue = vec3(0.018, 0.125, 0.39);
    vec3 rose = vec3(0.34, 0.052, 0.17);
    float blush = smoothstep(-0.2, 0.38, q.x + 0.65 * warp.x - 0.42 * q.y);
    vec3 haze = mix(blue, indigo, smoothstep(-0.25, 0.13, q.y + warp.z));
    haze = mix(haze, rose, blush * (0.35 + 0.55 * wisps));
    vec3 col = night + haze * (0.045 + 0.14 * wisps) * (0.3 + mantle);
    vec3 light = mix(vec3(0.24, 0.50, 1.0), vec3(1.0, 0.46, 0.64), blush);
    vec3 inner = mix(light, vec3(1.0, 0.79, 0.67), 0.52 * ridges);
    float emission = (0.24 + 0.76 * galactic) * (0.14 + 1.12 * wisps);
    col += emission * (haze * mantle * 0.39 + inner * stream * (0.026 + 0.18 * ridges));
    col *= 1.0 - 0.86 * dust;
    gl_FragColor = vec4(col, uFade);
  }
`

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aBright;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uFade;
  uniform float uPixelRatio;
  varying float vBright;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float twinkle = aBright > 0.5
      ? 0.8 + 0.2 * sin(uTime * (0.42 + aPhase * 0.7) + aPhase * 14.0)
      : 0.92 + 0.08 * sin(uTime * (0.22 + aPhase * 0.35) + aPhase * 18.0);
    float dist = max(-mv.z, 1.0);
    gl_PointSize = clamp(aSize * twinkle * uPixelRatio * (112.0 / dist), 1.6, 22.0 * uPixelRatio);
    vBright = aBright;
    vAlpha = uFade * twinkle * mix(0.22, 1.32, smoothstep(1.4, 6.0, aSize));
    vColor = aColor;
    gl_Position = projectionMatrix * mv;
  }
`

const STAR_FRAG = /* glsl */ `
  varying float vBright;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * mix(6.0, 32.0, vBright)) + 0.09 * exp(-d * d * 4.0);
    float rayH = exp(-abs(uv.y) * 42.0) * exp(-abs(uv.x) * 8.0);
    float rayV = exp(-abs(uv.x) * 42.0) * exp(-abs(uv.y) * 8.0);
    float flare = (rayH + rayV) * vBright * 0.42;
    float a = (core + flare) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * (1.0 + 1.4 * vBright), min(a, 0.95));
  }
`

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

const TEMPERATURES = ['#bcd4ff', '#fff9f2', '#ffe3b3', '#ffbe85'] as const

function pickTemperature(rng: () => number, scratch: THREE.Color) {
  const roll = rng()
  const index = roll < 0.24 ? 0 : roll < 0.68 ? 1 : roll < 0.9 ? 2 : 3
  return scratch.set(TEMPERATURES[index])
}

/** 远景星云和恒星随观察者平移，中近景粒子保留视差。 */
export function StarfieldDome() {
  const root = useRef<THREE.Group>(null)
  const shellMat = useRef<THREE.ShaderMaterial>(null)
  const starMat = useRef<THREE.ShaderMaterial>(null)

  const noise = useMemo(createNoiseVolume, [])
  const shellUniforms = useMemo(
    () => ({
      uFade: { value: 0 },
      uNoise: { value: noise },
      uCenter: { value: galacticFrame.center.clone() },
      uBand: { value: galacticFrame.band.clone() },
      uPole: { value: galacticFrame.pole.clone() },
    }),
    [noise],
  )

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFade: { value: 0 },
      uPixelRatio: { value: 1 },
    }),
    [],
  )

  const geometry = useMemo(() => {
    const rng = createRng(88021)
    const pos = new Float32Array(STAR_COUNT * 3)
    const size = new Float32Array(STAR_COUNT)
    const bright = new Float32Array(STAR_COUNT)
    const phase = new Float32Array(STAR_COUNT)
    const color = new Float32Array(STAR_COUNT * 3)
    const scratch = new THREE.Color()
    const dir = new THREE.Vector3()

    for (let i = 0; i < STAR_COUNT; i++) {
      const radius = 92 + rng() * 38
      if (rng() < 0.4) {
        const lon = rng() < 0.5 ? (rng() + rng() + rng() - 1.5) * 1.35 : rng() * Math.PI * 2
        const lat = (rng() + rng() + rng() - 1.5) * 0.22
        onStarfield(dir, lon, lat, radius)
      } else {
        dir.setFromSphericalCoords(radius, Math.acos(2 * rng() - 1), rng() * Math.PI * 2)
        dir.y += 1.6
      }
      dir.toArray(pos, i * 3)
      const isBright = rng() < 0.032
      size[i] = isBright ? 8 + rng() * 11 : 1.4 + rng() ** 2 * 3.7
      bright[i] = isBright ? 1 : 0
      phase[i] = rng()
      pickTemperature(rng, scratch)
      color[i * 3] = scratch.r
      color[i * 3 + 1] = scratch.g
      color[i * 3 + 2] = scratch.b
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    geo.setAttribute('aBright', new THREE.BufferAttribute(bright, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    return geo
  }, [])

  useEffect(() => {
    return () => {
      geometry.dispose()
    }
  }, [geometry])
  useEffect(() => () => noise.dispose(), [noise])

  useFrame(({ clock, gl, camera }) => {
    const fade = smoothstep(0.26, 0.68, galaxyMorph.value)
    // 在房间隐去前把天幕叠在所有室内材质上，避免墙面遮住正在浮现的星河。
    const overlap = galaxyMorph.value < 0.73
    if (root.current) root.current.children.forEach((obj, i) => {
      obj.renderOrder = overlap ? 11+i : i-2
    })
    const time = clock.elapsedTime
    const ratio = gl.getPixelRatio()
    if (shellMat.current) {
      shellMat.current.depthTest = !overlap
      shellMat.current.uniforms.uFade.value = fade
    }
    if (starMat.current) {
      starMat.current.depthTest = !overlap
      starMat.current.uniforms.uFade.value = fade
      starMat.current.uniforms.uTime.value = time
      starMat.current.uniforms.uPixelRatio.value = ratio
    }
    if (root.current) {
      root.current.visible = fade > 0.002
      root.current.position.copy(camera.position)
      root.current.position.y -= 1.6
    }
  })

  return (
    <group ref={root} visible={false}>
      <mesh position={[0, 1.6, 0]} frustumCulled={false} renderOrder={-2} raycast={() => null}>
        <sphereGeometry args={[140, 48, 32]} />
        <shaderMaterial
          ref={shellMat}
          vertexShader={SHELL_VERT}
          fragmentShader={SHELL_FRAG}
          uniforms={shellUniforms}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <points geometry={geometry} frustumCulled={false} renderOrder={-1} raycast={() => null}>
        <shaderMaterial
          ref={starMat}
          vertexShader={STAR_VERT}
          fragmentShader={STAR_FRAG}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          fog={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}
