import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng } from '../textures/canvasKit'
import { galaxyMorph } from './galaxyState'

const STAR_COUNT = 6000
const EYE_Y = 1.6

/**
 * 与 Galaxy.tsx 共用的银道面：银心指向正前方偏上，银带相对水平倾斜 38°。
 * 推门进入星河后，不转头就能看见斜贯视野的银心。
 */
const GALACTIC_CENTER = new THREE.Vector3(0.22, 0.25, -1).normalize()
const GALACTIC_TILT = (38 * Math.PI) / 180

function galacticFrame() {
  const center = GALACTIC_CENTER.clone()
  const horizontal = new THREE.Vector3(0, 1, 0).cross(center)
  if (horizontal.lengthSq() < 1e-8) horizontal.set(1, 0, 0)
  horizontal.normalize()
  const vertical = new THREE.Vector3().crossVectors(center, horizontal).normalize()
  const band = horizontal
    .clone()
    .multiplyScalar(Math.cos(GALACTIC_TILT))
    .addScaledVector(vertical, Math.sin(GALACTIC_TILT))
    .normalize()
  const pole = new THREE.Vector3().crossVectors(center, band).normalize()
  return { center, band, pole }
}

const FRAME = galacticFrame()

const SHELL_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vDir = world.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const SHELL_FRAG = /* glsl */ `
  uniform vec3 uCenter;
  uniform vec3 uBand;
  uniform vec3 uPole;
  uniform float uFade;
  uniform float uTime;
  varying vec3 vDir;

  float hash13(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.02 + vec3(1.7, 9.2, 2.8);
      a *= 0.5;
    }
    return v;
  }

  float fbmLow(vec3 p) {
    return 0.62 * vnoise(p) + 0.38 * vnoise(p * 2.05 + vec3(1.7, 8.3, 2.2));
  }

  vec3 nebula(vec3 dir, vec3 axis, vec3 primary, vec3 secondary) {
    float ang = max(dot(dir, axis), 0.0);
    float lobe = pow(ang, 22.0);
    vec3 p = dir * 3.6 + axis * 1.8;
    float w = fbmLow(p);
    float fil = fbmLow(p * 1.85 + vec3(w, w * 1.35, w * 0.55) * 1.6);
    float threads = smoothstep(0.4, 0.78, fil);
    float veil = smoothstep(0.32, 0.7, w);
    float mask = lobe * threads * (0.25 + 0.75 * veil);
    return mix(secondary, primary, threads) * mask;
  }

  float pinpricks(vec3 dir, float scale, float gate, float radius, float latBoost) {
    vec3 grid = dir * scale;
    vec3 ip = floor(grid);
    float h = hash13(ip);
    float on = step(gate, h);
    vec3 jitter = vec3(hash13(ip + 0.17), hash13(ip + 0.41), hash13(ip + 0.73)) - 0.5;
    float d = length(fract(grid) - 0.5 - jitter * 0.75);
    float tw = 0.78 + 0.22 * sin(uTime * (0.35 + h * 1.4) + h * 30.0);
    return on * smoothstep(radius, 0.0, d) * tw * (0.45 + latBoost) * 1.2;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float gx = dot(dir, uCenter);
    float gy = dot(dir, uBand);
    float gz = dot(dir, uPole);
    float lat = asin(clamp(gz, -1.0, 1.0));
    float lon = atan(gy, gx);

    float core = exp(-lon * lon * 1.2) * exp(-lat * lat * 12.0);
    float halfWidth = 0.07 + 0.12 * exp(-lon * lon * 0.48);
    float disk = exp(-(lat * lat) / (halfWidth * halfWidth));
    disk *= 0.08 + 0.92 * exp(-lon * lon * 0.55);

    float along = fbm(vec3(lon * 1.7, lat * 3.2, 0.35) + vec3(0.0, uTime * 0.002, 0.0));
    float detail = fbm(vec3(lon * 3.8, lat * 5.2 + along * 0.35, 2.2));
    float clumps = smoothstep(0.38, 0.76, along);
    float fibers = smoothstep(0.45, 0.8, detail);
    float glow = disk * (0.16 + 0.9 * clumps) * (0.38 + 0.75 * fibers);
    glow += core * (0.26 + 0.48 * fibers);

    // 两层域扭曲：暗尘沿银道撕成云絮，而不是一条笔直黑带
    vec3 dustP = vec3(gx, gz, gy) * 3.1;
    vec3 q = vec3(
      fbmLow(dustP),
      fbmLow(dustP + vec3(5.2, 1.3, 2.8)),
      fbmLow(dustP + vec3(1.7, 4.4, 8.1))
    );
    vec3 warped = dustP + (q - 0.5) * 2.4;
    vec3 r = vec3(
      fbmLow(warped + q * 1.2 + vec3(1.2, 8.4, 0.6)),
      fbmLow(warped + q * 1.2 + vec3(7.1, 0.5, 2.2)),
      fbmLow(warped + q * 1.2 + vec3(0.4, 3.6, 6.5))
    );
    vec3 dustW = warped + (r - 0.5) * 1.9;
    float field = fbm(dustW);
    float shreds = fbmLow(dustW * 1.8 + vec3(2.0, 5.5, 1.1));
    float lanes = smoothstep(0.42, 0.8, field) * (0.25 + 0.75 * smoothstep(0.36, 0.76, shreds));
    lanes *= exp(-lat * lat * 16.0) * smoothstep(0.0, 0.22, disk);
    float dustMask = smoothstep(0.06, 0.82, lanes);
    glow *= 1.0 - dustMask * 0.88;
    glow = pow(max(glow, 0.0), 1.45);

    vec3 nightA = vec3(0.00784, 0.01569, 0.05098);
    vec3 nightB = vec3(0.01961, 0.03922, 0.10980);
    vec3 night = mix(nightA, nightB, smoothstep(-0.25, 0.8, dir.y));
    vec3 amber = vec3(0.97, 0.68, 0.36);
    vec3 roseGold = vec3(0.90, 0.50, 0.46);
    vec3 indigo = vec3(0.10, 0.24, 0.65);
    vec3 cyan = vec3(0.24, 0.72, 0.88);
    vec3 violet = vec3(0.48, 0.28, 0.86);
    float heart = pow(max(core, 0.0), 2.4);

    vec3 bandCol = mix(indigo, cyan, smoothstep(0.04, 0.42, glow));
    bandCol = mix(bandCol, violet, smoothstep(0.22, 0.78, glow));
    bandCol = mix(bandCol, amber, clamp(heart, 0.0, 0.8));
    bandCol = mix(bandCol, roseGold, clamp(heart * 0.7, 0.0, 0.4));
    vec3 col = night + bandCol * glow * 0.38;
    col = mix(col, vec3(0.032, 0.016, 0.03), dustMask * 0.82);

    vec3 frontAxis = normalize(vec3(0.30, -0.16, -1.0));
    float frontAng = max(dot(dir, frontAxis), 0.0);
    float frontLobe = pow(frontAng, 12.0);
    vec3 frontP = dir * 2.15 + frontAxis * 1.3;
    float frontW = fbmLow(frontP);
    float frontFil = fbmLow(frontP * 1.28 + vec3(frontW * 1.25, frontW * 0.45, 0.2));
    float frontSoft = smoothstep(0.2, 0.8, frontFil);
    float frontVeil = smoothstep(0.16, 0.74, frontW);
    float frontMask = frontLobe * (0.4 + 0.6 * frontSoft) * (0.48 + 0.52 * frontVeil);
    vec3 frontRose = vec3(0.86, 0.46, 0.60);
    vec3 frontViolet = vec3(0.62, 0.40, 0.84);
    vec3 frontWarm = mix(frontRose, frontViolet, 0.46);
    vec3 frontTint = mix(vec3(0.22, 0.62, 0.74), frontWarm, 0.72);
    col += frontTint * frontMask * 0.3;
    col += vec3(0.52, 0.30, 0.40) * pow(max(dot(dir, normalize(vec3(0.12, -0.04, -1.0))), 0.0), 8.0) * 0.028;
    col += nebula(dir, normalize(vec3(-0.78, 0.62, 0.58)), vec3(0.490, 0.361, 1.0), vec3(0.408, 0.722, 1.0)) * 0.48;
    col += nebula(dir, normalize(vec3(0.84, 0.14, 0.7)), vec3(1.0, 0.678, 0.400), vec3(0.851, 0.345, 0.549)) * 0.48;

    float bandBoost = exp(-lat * lat * 36.0);
    float stars = pinpricks(dir, 72.0, 0.58, 0.15, bandBoost * 1.8);
    stars += pinpricks(dir, 148.0, 0.8, 0.11, bandBoost * 2.6) * 0.85;
    vec3 starCol = mix(vec3(0.74, 0.84, 1.0), vec3(1.0, 0.93, 0.8), hash13(floor(dir * 72.0) + 3.0));
    col += starCol * stars * (0.35 + 0.9 * bandBoost);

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
    gl_PointSize = clamp(aSize * twinkle * uPixelRatio * (112.0 / dist), 1.15, 9.0 * uPixelRatio);
    vBright = aBright;
    vAlpha = uFade * twinkle * 1.2;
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
    float core = exp(-d * d * 24.0);
    float rayH = exp(-abs(uv.y) * 42.0) * exp(-abs(uv.x) * 8.0);
    float rayV = exp(-abs(uv.x) * 42.0) * exp(-abs(uv.y) * 8.0);
    float flare = (rayH + rayV) * vBright * 0.42;
    float a = (core + flare) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor, min(a, 0.95));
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

/** 140m 银河天球 + 6000 颗黑体色温恒星。居家态整组不绘制。 */
export function StarfieldDome() {
  const root = useRef<THREE.Group>(null)
  const shellMat = useRef<THREE.ShaderMaterial>(null)
  const starMat = useRef<THREE.ShaderMaterial>(null)

  const shellUniforms = useMemo(
    () => ({
      uFade: { value: 0 },
      uTime: { value: 0 },
      uCenter: { value: FRAME.center.clone() },
      uBand: { value: FRAME.band.clone() },
      uPole: { value: FRAME.pole.clone() },
    }),
    [],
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
      const onBand = rng() < 0.45
      if (onBand) {
        const lon = rng() < 0.5 ? (rng() + rng() + rng() - 1.5) * 1.15 : rng() * Math.PI * 2
        const lat = (rng() + rng() + rng() - 1.5) * 0.11
        const cl = Math.cos(lat)
        dir
          .copy(FRAME.center)
          .multiplyScalar(cl * Math.cos(lon))
          .addScaledVector(FRAME.band, cl * Math.sin(lon))
          .addScaledVector(FRAME.pole, Math.sin(lat))
          .normalize()
      } else {
        const theta = rng() * Math.PI * 2
        const phi = Math.acos(2 * rng() - 1)
        dir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
      }
      const radius = 85 + rng() * 45
      pos[i * 3] = dir.x * radius
      pos[i * 3 + 1] = EYE_Y + dir.y * radius
      pos[i * 3 + 2] = dir.z * radius

      const isBright = rng() < 0.04
      size[i] = isBright ? 4.5 + rng() * 4 : 1.4 + rng() * 1.8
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

  useFrame(({ clock, gl }) => {
    const fade = smoothstep(0.42, 0.92, galaxyMorph.value)
    const time = clock.getElapsedTime()
    const ratio = gl.getPixelRatio()
    if (shellMat.current) {
      shellMat.current.uniforms.uFade.value = fade
      shellMat.current.uniforms.uTime.value = time
    }
    if (starMat.current) {
      starMat.current.uniforms.uFade.value = fade
      starMat.current.uniforms.uTime.value = time
      starMat.current.uniforms.uPixelRatio.value = ratio
    }
    if (root.current) root.current.visible = fade > 0.002
  })

  return (
    <group ref={root} visible={false}>
      <mesh position={[0, EYE_Y, 0]} frustumCulled={false} renderOrder={1} raycast={() => null}>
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
      <points geometry={geometry} frustumCulled={false} renderOrder={2} raycast={() => null}>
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
