import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAmbienceStore, type SkyMode } from '../store/useAmbienceStore'
import { useSceneStore } from '../store/useSceneStore'
import { createRng } from '../textures/canvasKit'
import { galaxyMorph, MORPH_DURATION, smooth01 } from './galaxyState'
import { gesturePointer } from './gestureInput'
import { TREE } from './layout'
import { FOLIAGE, radiusAt, Y_BASE } from './treeShape'

const COUNT = 24000
const HUB_Y = 1.6

/** 与 StarfieldDome 同一银道面：银心在正前方，倾角 38°。 */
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

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform vec3 uPointer3D;
  uniform float uPointerStrength;
  uniform float uPixelRatio;
  attribute vec3 aTreePos;
  attribute vec3 aGalaxyPos;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSparkle;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;

  vec3 rotateY(vec3 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  }

  void main() {
    float local = clamp(uMorph * 1.4 - aPhase * 0.4, 0.0, 1.0);
    float e = local * local * (3.0 - 2.0 * local);

    vec3 pos = mix(aTreePos, aGalaxyPos, e);

    float vortex = sin(e * 3.14159265);
    pos = rotateY(pos, vortex * (2.4 + aPhase * 2.0));
    pos.y += vortex * (0.35 + aPhase * 0.55);
    pos.xz *= 1.0 + vortex * 0.16;

    float g = e;
    pos = rotateY(pos, sin(uTime * 0.08 + aPhase * 6.2831) * 0.18 * g);
    pos.x += sin(uTime * 0.28 + pos.z * 0.35 + aPhase * 5.0) * 0.08 * g;
    pos.y += sin(uTime * 0.33 + pos.x * 0.4 + aPhase * 3.0) * 0.06 * g;
    pos.z += cos(uTime * 0.24 + pos.y * 0.35 + aPhase * 4.0) * 0.08 * g;

    float rise = step(0.82, fract(aPhase * 7.0)) * (1.0 - e);
    pos.y += rise * mod(uTime * (0.05 + aPhase * 0.05) + aPhase * 2.0, 0.35);

    vec3 away = pos - uPointer3D;
    float d = length(away);
    float push = uPointerStrength * exp(-d * d * 1.8) * g;
    pos += normalize(away + vec3(0.0001)) * push * 0.55;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mv.z, 0.2);
    float nearFade = smoothstep(0.35, 0.85, dist);
    float twinkle = 0.84 + 0.16 * sin(uTime * (0.7 + aPhase * 1.4) + aPhase * 40.0);
    gl_PointSize = clamp(aSize * (0.82 + 0.25 * twinkle) * uPixelRatio * (22.0 / dist), 1.1, 10.5 * uPixelRatio);
    vAlpha = mix(0.16, 0.58, e) * twinkle * mix(1.0, nearFade, e);
    vColor = mix(vec3(1.0, 0.86, 0.62), aColor, e);
    vSparkle = aSparkle * twinkle * e;
    gl_Position = projectionMatrix * mv;
  }
`

const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 18.0);
    float halo = exp(-d * d * 4.5) * 0.16;
    float crossA = max(0.0, 1.0 - abs(uv.x) * 40.0) * max(0.0, 1.0 - abs(uv.y) * 7.0);
    float crossB = max(0.0, 1.0 - abs(uv.y) * 40.0) * max(0.0, 1.0 - abs(uv.x) * 7.0);
    float sparkle = (crossA + crossB) * vSparkle * 0.4;
    float a = (core + halo) * vAlpha + sparkle * 0.28;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor, min(a, 0.94));
  }
`

const IVORY = new THREE.Color('#fff6ea')
const GOLD = new THREE.Color('#f3d2a2')
const ICE = new THREE.Color('#c5d6ff')
const ROSE = new THREE.Color('#e7b7c6')
const ARM_GOLD = new THREE.Color('#ffd89e')
const ARM_ROSE = new THREE.Color('#f0a8c8')
const ARM_ICE = new THREE.Color('#b4d4ff')
const ARM_VIOLET = new THREE.Color('#c4b0ff')
const ARM_COUNT = Math.floor(COUNT * 0.45)
const BAND_COUNT = Math.floor(COUNT * 0.35)

const _forward = new THREE.Vector3()
const _center = new THREE.Vector3()
const _plane = new THREE.Plane()
const _hit = new THREE.Vector3()
const _ndc = new THREE.Vector2()
const _dir = new THREE.Vector3()

function placeOnBand(lon: number, lat: number, radius: number, out: THREE.Vector3) {
  const cl = Math.cos(lat)
  out
    .copy(FRAME.center)
    .multiplyScalar(cl * Math.cos(lon))
    .addScaledVector(FRAME.band, cl * Math.sin(lon))
    .addScaledVector(FRAME.pole, Math.sin(lat))
    .multiplyScalar(radius)
  out.y += HUB_Y
  return out
}

/**
 * 圣诞树螺旋解构成与天球银河对齐的近中景星海。
 * 银心与主带斜贯正前方，暗尘裂缝留在带内，玩家移动时有前后视差。
 */
export function Galaxy() {
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const previousSky = useRef<SkyMode | null>(null)
  const material = useRef<THREE.ShaderMaterial>(null)
  const lastMove = useRef(0)
  const pointerTarget = useRef(new THREE.Vector3(0, 1.6, 0))

  const geometry = useMemo(() => {
    const rng = createRng(20251204)
    const gaussian = () => (rng() + rng() + rng() - 1.5) / 1.5
    const tree = new Float32Array(COUNT * 3)
    const galaxy = new Float32Array(COUNT * 3)
    const colors = new Float32Array(COUNT * 3)
    const sizes = new Float32Array(COUNT)
    const phases = new Float32Array(COUNT)
    const sparkles = new Float32Array(COUNT)
    const scratch = new THREE.Color()

    for (let i = 0; i < COUNT; i++) {
      if (rng() < 0.22) {
        const s = rng()
        const angle = s * 9 * Math.PI * 2 + (rng() - 0.5) * 0.25
        const r = radiusAt(s) + 0.03
        tree[i * 3] = TREE.x + Math.cos(angle) * r
        tree[i * 3 + 1] = Y_BASE + 0.06 + s * (FOLIAGE - 0.18)
        tree[i * 3 + 2] = TREE.z + Math.sin(angle) * r
      } else {
        const f = Math.pow(rng(), 0.8)
        const angle = rng() * Math.PI * 2
        const r = radiusAt(f) * (0.35 + 0.65 * Math.sqrt(rng()))
        tree[i * 3] = TREE.x + Math.cos(angle) * r
        tree[i * 3 + 1] = Y_BASE + f * FOLIAGE + (rng() - 0.5) * 0.08
        tree[i * 3 + 2] = TREE.z + Math.sin(angle) * r
      }

      let inBand = false
      if (i < ARM_COUNT) {
        const arm = i & 1
        const u = Math.pow(rng(), 0.78)
        const radius = 3.0 + u * 13.0
        const theta = arm * Math.PI + u * Math.PI * 3.2 + (rng() - 0.5) * (0.25 + u * 0.45)
        const y = -0.15 + u * 7.35 + (rng() - 0.5) * (0.45 + u * 1.1)
        _dir.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius)
        if (arm === 0) {
          scratch.copy(ARM_GOLD)
          if (rng() < 0.22) scratch.lerp(ARM_ROSE, 0.55)
        } else {
          scratch.copy(ARM_ICE)
          if (rng() < 0.22) scratch.lerp(ARM_VIOLET, 0.55)
        }
      } else if (i < ARM_COUNT + BAND_COUNT) {
        inBand = true
        const lon = rng() < 0.36 ? gaussian() * 1.7 : rng() * Math.PI * 2
        const bulge = Math.exp(-lon * lon * 1.05)
        let lat = gaussian() * (0.05 + bulge * 0.085)
        const lane = Math.sin(lon * 2.3 + 0.45) * 0.032 + Math.sin(lon * 5.4 - 0.6) * 0.016
        const gap = 0.016 + bulge * 0.014
        if (Math.abs(lat - lane) < gap) lat += Math.sign(lat - lane || 1) * (0.05 + rng() * 0.045)
        const radius = 8 + rng() * 14
        placeOnBand(lon, lat, radius, _dir)
      } else {
        const radius = 2.4 + rng() * 10.6
        const theta = rng() * Math.PI * 2
        const phi = Math.acos(2 * rng() - 1)
        _dir.set(
          radius * Math.sin(phi) * Math.cos(theta),
          HUB_Y + radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta),
        )
      }
      galaxy[i * 3] = _dir.x
      galaxy[i * 3 + 1] = _dir.y
      galaxy[i * 3 + 2] = _dir.z

      if (i >= ARM_COUNT) {
        const roll = rng()
        if (roll < 0.05) scratch.copy(ROSE)
        else if (roll < 0.28) scratch.copy(ICE)
        else if (roll < 0.62) scratch.copy(IVORY)
        else scratch.copy(GOLD)
      }
      const dim = i < ARM_COUNT ? 1 : inBand ? 0.82 + rng() * 0.28 : 0.66 + rng() * 0.28
      colors[i * 3] = scratch.r * dim
      colors[i * 3 + 1] = scratch.g * dim
      colors[i * 3 + 2] = scratch.b * dim

      const sparkle = rng() < 0.035
      sizes[i] = sparkle ? 3.6 + rng() * 1.9 : 1.8 + Math.pow(rng(), 0.85) * 2.7
      sparkles[i] = sparkle ? 1 : 0
      phases[i] = rng()
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(tree, 3))
    geo.setAttribute('aTreePos', new THREE.BufferAttribute(tree, 3))
    geo.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxy, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    geo.setAttribute('aSparkle', new THREE.BufferAttribute(sparkles, 1))
    return geo
  }, [])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uPointer3D: { value: new THREE.Vector3(0, 1.6, 0) },
      uPointerStrength: { value: 0 },
      uPixelRatio: { value: 1 },
    }),
    [],
  )

  useEffect(() => {
    return () => {
      geometry.dispose()
    }
  }, [geometry])

  useEffect(() => {
    const { skyMode, setSkyMode } = useAmbienceStore.getState()
    if (isGalaxyMode) {
      previousSky.current = skyMode
      setSkyMode('aurora')
    } else if (previousSky.current) {
      setSkyMode(previousSky.current)
      previousSky.current = null
    }
  }, [isGalaxyMode])

  useEffect(() => {
    const onMove = () => {
      lastMove.current = performance.now()
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame((state, delta) => {
    const mat = material.current
    if (!mat) return
    const dt = Math.min(delta, 0.05)
    const target = useSceneStore.getState().isGalaxyMode ? 1 : 0
    const progress = galaxyMorph.progress
    const step = dt / MORPH_DURATION
    galaxyMorph.progress = target > progress ? Math.min(1, progress + step) : Math.max(0, progress - step)
    const eased = smooth01(Math.min(1, Math.max(0, galaxyMorph.progress)))
    galaxyMorph.value = eased

    mat.uniforms.uTime.value = state.clock.getElapsedTime()
    mat.uniforms.uMorph.value = eased
    mat.uniforms.uPixelRatio.value = state.gl.getPixelRatio()

    _forward.set(0, 0, -1).applyQuaternion(state.camera.quaternion)
    _center.copy(state.camera.position).addScaledVector(_forward, 4.5)
    _plane.setFromNormalAndCoplanarPoint(_forward, _center)
    const pointerNdc = gesturePointer.active ? _ndc.set(gesturePointer.x, gesturePointer.y) : state.pointer
    state.raycaster.setFromCamera(pointerNdc, state.camera)
    if (state.raycaster.ray.intersectPlane(_plane, _hit)) {
      pointerTarget.current.copy(_hit)
    }
    const pointer = mat.uniforms.uPointer3D.value as THREE.Vector3
    pointer.lerp(pointerTarget.current, 1 - Math.exp(-10 * dt))
    const active = (gesturePointer.active || performance.now() - lastMove.current < 700) && useSceneStore.getState().phase === 'explore'
    const strength = mat.uniforms.uPointerStrength
    strength.value += ((active ? 1 : 0) - strength.value) * (1 - Math.exp(-5 * dt))
  })

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={6}>
      <shaderMaterial
        ref={material}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        fog={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
