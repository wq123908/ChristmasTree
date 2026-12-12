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

/** 与 StarfieldDome 同一银道面：银河从头顶垂落到正前方。 */
const GALACTIC_CENTER = new THREE.Vector3(0.08, 0.22, -1).normalize()
const GALACTIC_TILT = (58 * Math.PI) / 180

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
  attribute float aLayer;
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
    float nearFade = smoothstep(4.0, 10.0, dist);
    float twinkle = 0.86 + 0.14 * sin(uTime * (0.55 + aPhase * 1.1) + aPhase * 40.0);
    if (aLayer > 0.5) {
      gl_PointSize = clamp(aSize * twinkle * uPixelRatio * (14.0 / dist), 0.95, 2.5 * uPixelRatio);
      vAlpha = mix(0.15, 0.58, e) * twinkle * nearFade;
    } else {
      gl_PointSize = clamp(aSize * twinkle * uPixelRatio * (38.0 / dist), 1.15, 4.8 * uPixelRatio);
      vAlpha = mix(0.18, 0.62, e) * twinkle;
      float topBoost = 1.0 + 0.32 * smoothstep(10.0, 48.0, pos.y);
      gl_PointSize *= topBoost;
      vAlpha = min(vAlpha * topBoost, 0.72);
    }
    vColor = mix(vec3(1.0, 0.86, 0.62), aColor, e);
    vSparkle = aSparkle;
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
    float core = exp(-d * d * 16.0);
    float rayH = exp(-abs(uv.y) * 36.0) * exp(-abs(uv.x) * 7.0);
    float rayV = exp(-abs(uv.x) * 36.0) * exp(-abs(uv.y) * 7.0);
    float a = core * vAlpha + (rayH + rayV) * vSparkle * vAlpha * 0.42;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor, min(a, 0.94));
  }
`

const DIAMOND = new THREE.Color('#ffffff')
const SEA = new THREE.Color('#8ecaff')
const ROSE = new THREE.Color('#ffbddc')
const GOLD = new THREE.Color('#ffe0a3')
const FAR_COUNT = 19200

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
    const tree = new Float32Array(COUNT * 3)
    const galaxy = new Float32Array(COUNT * 3)
    const colors = new Float32Array(COUNT * 3)
    const sizes = new Float32Array(COUNT)
    const phases = new Float32Array(COUNT)
    const layers = new Float32Array(COUNT)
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

      if (i < FAR_COUNT) {
        let placed = false
        for (let guard = 0; guard < 16 && !placed; guard++) {
          const lon = -1.45 + rng() * 2.9
          const u1 = Math.max(1e-7, rng())
          const u2 = rng()
          const lat = Math.sqrt(-2 * Math.log(u1)) * Math.cos(Math.PI * 2 * u2) * 0.13
          if (Math.abs(lat) < 0.032 && rng() < 0.65) continue
          const radius = 44 + rng() * 44
          placeOnBand(lon, lat, radius, _dir)
          placed = true
        }
        if (!placed) placeOnBand(0.2, 0.12, 70, _dir)
        layers[i] = 0
        const bright = rng() < 0.08
        sparkles[i] = bright ? 1 : 0
        sizes[i] = bright ? 2.4 + rng() * 0.8 : 0.8 + rng() * 1.5
      } else {
        let clear = false
        for (let guard = 0; guard < 12 && !clear; guard++) {
          const radius = 11 + rng() * 27
          const theta = rng() * Math.PI * 2
          const phi = Math.acos(2 * rng() - 1)
          _dir.set(
            radius * Math.sin(phi) * Math.cos(theta),
            radius * Math.cos(phi),
            radius * Math.sin(phi) * Math.sin(theta),
          )
          const dx = _dir.x
          const dy = _dir.y + 19
          const dz = _dir.z + 18
          clear = dx * dx + dy * dy + dz * dz > 17.4 * 17.4
        }
        layers[i] = 1
        sparkles[i] = 0
        sizes[i] = 0.65 + rng() * 0.8
      }
      galaxy[i * 3] = _dir.x
      galaxy[i * 3 + 1] = _dir.y
      galaxy[i * 3 + 2] = _dir.z

      const roll = rng()
      if (roll < 0.4) scratch.copy(DIAMOND)
      else if (roll < 0.7) scratch.copy(SEA)
      else if (roll < 0.85) scratch.copy(ROSE)
      else scratch.copy(GOLD)
      colors[i * 3] = scratch.r
      colors[i * 3 + 1] = scratch.g
      colors[i * 3 + 2] = scratch.b
      phases[i] = rng()
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(tree, 3))
    geo.setAttribute('aTreePos', new THREE.BufferAttribute(tree, 3))
    geo.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxy, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    geo.setAttribute('aLayer', new THREE.BufferAttribute(layers, 1))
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
    <points geometry={geometry} frustumCulled={false} renderOrder={1}>
      <shaderMaterial
        ref={material}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        transparent
        depthTest
        depthWrite={false}
        fog={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
