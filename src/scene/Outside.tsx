import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useAmbienceStore } from '../store/useAmbienceStore'
import { createRng } from '../textures/canvasKit'
import { getGlowTexture } from './assets'

/**
 * 窗外夜幕 Dome Shader：深邃午夜蓝紫天穹、柔和流动的青绿/香槟金极光丝带、
 * 数千颗微闪繁星，以及地平线上错落的城市灯火。
 */
const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uAurora;
  uniform float uStars;
  uniform vec3 uMoonDir;
  varying vec3 vDir;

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
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p *= 2.0;
      a *= 0.5;
    }
    return v;
  }

  // 星空：把方向映射到经纬网格，每格随机一颗星并闪烁
  float starLayer(vec2 uv, float scale, float density) {
    vec2 g = uv * scale;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    float rnd = hash21(cell);
    if (rnd < 1.0 - density) return 0.0;
    vec2 offset = (vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5) * 0.6;
    float d = length(f - offset);
    float size = 0.03 + 0.05 * hash21(cell + 11.3);
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.8 + rnd * 2.4) + rnd * 40.0);
    return smoothstep(size, 0.0, d) * twinkle;
  }

  // 流动的极光丝带
  vec3 aurora(vec2 uv) {
    float n = fbm(vec2(uv.x * 2.2 + uTime * 0.02, uv.y * 3.2));
    float ribbon = smoothstep(0.4, 0.72, n);
    float rays = 0.6 + 0.4 * sin(uv.x * 62.0 + n * 9.0 + uTime * 0.5);
    float band = smoothstep(0.06, 0.34, uv.y) * smoothstep(0.95, 0.42, uv.y);
    vec3 col = mix(vec3(0.1, 0.92, 0.62), vec3(0.96, 0.82, 0.52), smoothstep(0.28, 0.72, uv.y + n * 0.25));
    col = mix(col, vec3(0.52, 0.36, 0.96), smoothstep(0.55, 0.95, uv.y));
    return col * ribbon * rays * band;
  }

  // 沿远处地平线铺三层楼群。用连续角坐标锁定窗光，漫游时无屏幕空间游移。
  vec3 city(vec3 behind, vec2 angle, float count, float level, float depth) {
    float unit = (angle.x / 6.2831853 + 0.5) * count;
    float id = floor(unit);
    float seed = hash21(vec2(id, count));
    float w = fract(unit);
    float halfWidth = 0.29 + 0.2 * hash21(vec2(count, id));
    float roof = level + 0.13 * seed * seed + 0.024 * sin(id * 0.24);
    float edge = abs(w-0.5);
    if (edge > halfWidth || angle.y > roof) return behind;
    float bay = floor(6.0 + seed * 9.0);
    vec2 p = vec2(w * bay, (roof-angle.y)*count*0.94);
    vec2 cell = floor(p);
    vec2 d = abs(fract(p)-0.5);
    vec2 aperture = 1.0-smoothstep(vec2(0.15,0.145),vec2(0.28,0.24),d);
    float lit = hash21(cell + vec2(id*37.0,count));
    float side = step(0.57+seed*0.18,w);
    vec3 silhouette = mix(vec3(0.018,0.026,0.059),vec3(0.104,0.12,0.2),depth);
    vec3 base = silhouette * (0.81+0.33*seed-0.22*side);
    vec3 windowLight = mix(vec3(1.0,0.53,0.19),vec3(0.45,0.64,1.0),step(0.7,lit));
    float lux = pow(hash21(cell+id*17.0),4.0) * (1.05-0.73*depth);
    float windows = aperture.x*aperture.y*step(0.04,halfWidth-edge);
    return base + windowLight*windows*lux + vec3(0.06,0.07,0.11)*(1.0-smoothstep(0.0,0.0018,roof-angle.y));
  }

  void main() {
    vec3 dir = normalize(vDir);
    float elev = asin(clamp(dir.y, -1.0, 1.0));
    float az = atan(dir.x, -dir.z);
    vec2 uv = vec2(az, elev);

    // 天穹：午夜蓝紫渐变 + 地平线附近的柔和雾光
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 zenith = vec3(0.012, 0.02, 0.07);
    vec3 mid = vec3(0.045, 0.06, 0.2);
    vec3 horizon = vec3(0.12, 0.15, 0.33);
    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
    col = mix(col, zenith, smoothstep(0.25, 0.85, h));
    col += vec3(0.08, 0.1, 0.2) * fbm(uv * 3.0) * smoothstep(0.5, 0.0, h) * 0.5;

    // 月晕
    float m = max(dot(dir, normalize(uMoonDir)), 0.0);
    col += vec3(0.55, 0.66, 1.0) * (pow(m, 180.0) * 0.5 + pow(m, 14.0) * 0.12);

    // 繁星（两层，越高越密）
    float stars = starLayer(uv, 26.0, 0.5) + starLayer(uv + 17.0, 52.0, 0.42) * 0.7;
    col += vec3(0.9, 0.94, 1.0) * stars * uStars * smoothstep(0.02, 0.3, h);

    // 极光
    col += aurora(uv) * uAurora * 0.85;

    if (elev < 0.19) {
      col += vec3(0.15,0.051,0.025)*exp(-abs(elev)*13.0);
      col = city(col,uv,139.0,-0.013,0.89);
      col = city(col,uv,87.0,-0.059,0.52);
      col = city(col,uv,46.0,-0.19,0.14);
      col = mix(col,vec3(0.017,0.022,0.051),smoothstep(0.3,0.89,-elev));
    }
    gl_FragColor = vec4(col, 1.0);
  }
`

/** 飘雪：Bokeh 散景光斑，近大远小、带景深朦胧感 */
const SNOW_VERT = /* glsl */ `
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uHeight;
  varying float vAlpha;
  varying float vBlur;
  void main() {
    vec3 p = position;
    p.y = mod(p.y - uTime * aSpeed, uHeight);
    p.x += sin(uTime * 0.5 + aPhase) * 0.3;
    p.z += cos(uTime * 0.4 + aPhase * 1.3) * 0.25;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(-mv.z, 0.6);
    float size = aSize * uPixelRatio * (38.0 / dist);
    gl_PointSize = min(size, 46.0 * uPixelRatio);
    vBlur = clamp(size / (46.0 * uPixelRatio), 0.0, 1.0);
    vAlpha = smoothstep(0.0, 0.6, p.y) * smoothstep(uHeight, uHeight - 1.2, p.y) * mix(0.9, 0.32, vBlur);
    gl_Position = projectionMatrix * mv;
  }
`

const SNOW_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  varying float vBlur;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float disc = smoothstep(1.0, 0.8, d);
    float rim = smoothstep(0.55, 0.95, d) * 0.35;
    float core = smoothstep(0.5, 0.0, d);
    float sharp = disc * 0.7 + core * 0.3;
    float bokeh = disc * (0.5 + rim);
    float a = mix(sharp, bokeh, vBlur);
    gl_FragColor = vec4(vec3(0.84, 0.9, 1.0), a * vAlpha * uOpacity);
  }
`

const MOON_POS = new THREE.Vector3(12, 11, -42)
const METEOR_FROM = new THREE.Vector3(12.5, 8.8, -30)
const METEOR_TO = new THREE.Vector3(-2.5, 4.6, -30)
const METEOR_DURATION = 2.2
const METEOR_TRAIL = 10

let trailTexture: THREE.CanvasTexture | null = null
function getTrailTexture() {
  if (trailTexture) return trailTexture
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 16
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 256, 0)
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
  grad.addColorStop(0.25, 'rgba(210, 225, 255, 0.55)')
  grad.addColorStop(1, 'rgba(180, 200, 255, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 16)
  trailTexture = new THREE.CanvasTexture(canvas)
  trailTexture.colorSpace = THREE.SRGBColorSpace
  return trailTexture
}

/** 窗外世界：极光星空夜幕、城市夜景、飘雪与许愿流星 */
export function Outside() {
  const pixelRatio = useThree((s) => s.viewport.dpr)
  const glow = getGlowTexture()
  const skyMode = useAmbienceStore((s) => s.skyMode)
  const meteorNonce = useAmbienceStore((s) => s.meteorNonce)
  const skyMaterial = useRef<THREE.ShaderMaterial>(null)
  const snowMaterial = useRef<THREE.ShaderMaterial>(null)
  const meteor = useRef<THREE.Group>(null)
  const meteorHead = useRef<THREE.SpriteMaterial>(null)
  const meteorTrail = useRef<THREE.MeshBasicMaterial>(null)
  const meteorStart = useRef(-1)
  const lastNonce = useRef(meteorNonce)

  const skyUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAurora: { value: 0.35 },
      uStars: { value: 1 },
      uMoonDir: { value: MOON_POS.clone().normalize() },
    }),
    [],
  )
  const snowUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uPixelRatio: { value: pixelRatio }, uHeight: { value: 9 }, uOpacity: { value: 1 } }),
    [pixelRatio],
  )
  const meteorDirection = useMemo(() => METEOR_TO.clone().sub(METEOR_FROM).normalize(), [])
  const meteorAngle = Math.atan2(-meteorDirection.y, -meteorDirection.x)

  const snow = useMemo(() => {
    const count = 1500
    const rng = createRng(777)
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const phases = new Float32Array(count)
    const sizes = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -10 + rng() * 22
      positions[i * 3 + 1] = rng() * 9
      positions[i * 3 + 2] = -16 + rng() * 8.1
      if (i % 6 === 0) {
        positions[i * 3] = -3.5 + rng() * 7
        positions[i * 3 + 2] = -8.1 + rng() * 2.14
      } else if (i % 5 === 0) {
        positions[i * 3] = (i % 2 ? -1 : 1)*(9.6 + rng()*5)
        positions[i * 3 + 2] = -9 + rng()*14
      }
      speeds[i] = 0.3 + rng() * 0.5
      phases[i] = rng() * Math.PI * 2
      sizes[i] = 1.4 + rng() * 2.4
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    return geo
  }, [])

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const k = 1 - Math.exp(-2.2 * Math.min(delta, 0.05))
    // R3F 会把 uniforms 复制进材质自身，因此直接更新材质上的 uniform
    const sky = skyMaterial.current
    const snowMat = snowMaterial.current
    if (sky) {
      const aurora = sky.uniforms.uAurora
      const stars = sky.uniforms.uStars
      aurora.value += ((skyMode === 'aurora' ? 1 : skyMode === 'stars' ? 0.14 : 0.35) - aurora.value) * k
      stars.value += ((skyMode === 'stars' ? 1.9 : 1) - stars.value) * k
      sky.uniforms.uTime.value = t
    }
    if (snowMat) {
      const opacity = snowMat.uniforms.uOpacity
      opacity.value += ((skyMode === 'snow' ? 1 : skyMode === 'aurora' ? 0.4 : 0) - opacity.value) * k
      snowMat.uniforms.uPixelRatio.value = pixelRatio
      snowMat.uniforms.uTime.value = t
    }

    // 许愿流星
    if (meteorNonce !== lastNonce.current) {
      lastNonce.current = meteorNonce
      meteorStart.current = t
    }
    if (meteorStart.current >= 0 && meteor.current) {
      const p = Math.min(1, (t - meteorStart.current) / METEOR_DURATION)
      const eased = 1 - Math.pow(1 - p, 2)
      meteor.current.position.lerpVectors(METEOR_FROM, METEOR_TO, eased)
      const fade = Math.sin(Math.PI * Math.min(1, p * 1.05)) ** 0.6
      if (meteorHead.current) meteorHead.current.opacity = fade
      if (meteorTrail.current) meteorTrail.current.opacity = fade * 0.9
      if (p >= 1) {
        meteorStart.current = -1
        if (meteorHead.current) meteorHead.current.opacity = 0
        if (meteorTrail.current) meteorTrail.current.opacity = 0
      }
    }
  })

  return (
    <group>
      {/* 夜幕 Dome：星空、极光与城市灯火全部在片元着色器里绘制 */}
      <mesh>
        <sphereGeometry args={[70, 48, 32]} />
        <shaderMaterial
          ref={skyMaterial}
          vertexShader={SKY_VERT}
          fragmentShader={SKY_FRAG}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* 月亮与月晕 */}
      <mesh position={MOON_POS}>
        <sphereGeometry args={[1.9, 32, 32]} />
        <meshBasicMaterial color={new THREE.Color(1.5, 1.46, 1.3)} />
      </mesh>
      <sprite position={MOON_POS} scale={[20, 20, 1]}>
        <spriteMaterial map={glow} color="#a9c2ff" opacity={0.3} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>

      {/* 许愿流星 */}
      <group ref={meteor} position={METEOR_FROM}>
        <sprite scale={[3.2, 3.2, 1]}>
          <spriteMaterial
            ref={meteorHead}
            map={glow}
            color={new THREE.Color(2.6, 2.7, 3.2)}
            opacity={0}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <mesh position={[-meteorDirection.x * METEOR_TRAIL * 0.5, -meteorDirection.y * METEOR_TRAIL * 0.5, 0]} rotation={[0, 0, meteorAngle]}>
          <planeGeometry args={[METEOR_TRAIL, 0.62]} />
          <meshBasicMaterial
            ref={meteorTrail}
            map={getTrailTexture()}
            color={new THREE.Color(1.8, 1.9, 2.4)}
            opacity={0}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Bokeh 飘雪 */}
      <points geometry={snow} renderOrder={1} frustumCulled={false}>
        <shaderMaterial
          ref={snowMaterial}
          vertexShader={SNOW_VERT}
          fragmentShader={SNOW_FRAG}
          uniforms={snowUniforms}
          transparent
          depthWrite={false}
        />
      </points>
    </group>
  )
}
