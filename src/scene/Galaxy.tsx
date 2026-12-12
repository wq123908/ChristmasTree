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

const COUNT = 18000
const BAND_FRACTION = 0.65
const HUB_Y = 1.6
/** 银道面相对竖直经圈再偏 28°，带面仍穿过天顶 */
const BAND_TILT = (28 * Math.PI) / 180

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
    float nearFade = smoothstep(0.22, 0.7, dist);
    float twinkle = 0.72 + 0.28 * sin(uTime * (0.9 + aPhase * 1.8) + aPhase * 40.0);
    gl_PointSize = clamp(aSize * (0.8 + 0.28 * twinkle) * uPixelRatio * (18.0 / dist), 1.0, 12.0 * uPixelRatio);
    vAlpha = mix(0.16, 0.78, e) * twinkle * mix(1.0, nearFade, e);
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
    float core = exp(-d * d * 9.0);
    float halo = pow(max(0.0, 1.0 - d), 1.7) * 0.28;
    float crossA = max(0.0, 1.0 - abs(uv.x) * 28.0) * max(0.0, 1.0 - abs(uv.y) * 4.2);
    float crossB = max(0.0, 1.0 - abs(uv.y) * 28.0) * max(0.0, 1.0 - abs(uv.x) * 4.2);
    float sparkle = (crossA + crossB) * vSparkle * 0.55;
    float a = (core + halo) * vAlpha + sparkle * 0.35;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * (1.0 + sparkle * 0.25), min(a, 0.92));
  }
`

const GOLD = new THREE.Color('#f4d5a6')
const BLUE = new THREE.Color('#b9ccf2')
const ROSE = new THREE.Color('#e6b3ca')

let hazeTexture: THREE.CanvasTexture | null = null
let hazeUsers = 0

function acquireHazeTexture() {
  hazeUsers += 1
  if (hazeTexture) return hazeTexture
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(255,255,255,0.9)')
  grad.addColorStop(0.35, 'rgba(255,255,255,0.28)')
  grad.addColorStop(0.7, 'rgba(255,255,255,0.06)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  hazeTexture = new THREE.CanvasTexture(canvas)
  hazeTexture.colorSpace = THREE.SRGBColorSpace
  hazeTexture.needsUpdate = true
  return hazeTexture
}

function fade01(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function releaseHazeTexture() {
  hazeUsers = Math.max(0, hazeUsers - 1)
  if (hazeUsers === 0 && hazeTexture) {
    hazeTexture.dispose()
    hazeTexture = null
  }
}

/** 银道坐标 → 世界坐标。赤道面穿过天顶，再绕竖直轴偏 28°。 */
function bandToWorld(radius: number, lon: number, lat: number): [number, number, number] {
  const cl = Math.cos(lat)
  const x0 = radius * cl * Math.cos(lon)
  const y0 = radius * cl * Math.sin(lon)
  const z0 = radius * Math.sin(lat)
  const c = Math.cos(BAND_TILT)
  const s = Math.sin(BAND_TILT)
  return [x0 * c - z0 * s, HUB_Y + y0, x0 * s + z0 * c]
}

const _forward = new THREE.Vector3()
const _center = new THREE.Vector3()
const _plane = new THREE.Plane()
const _hit = new THREE.Vector3()
const _ndc = new THREE.Vector2()

/**
 * 圣诞树 ⇄ 360° 银河带：树枝螺旋涡流解构后，铺成包围玩家的宽银带与近处散星。
 */
export function Galaxy() {
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const previousSky = useRef<SkyMode | null>(null)
  const material = useRef<THREE.ShaderMaterial>(null)
  const lastMove = useRef(0)
  const pointerTarget = useRef(new THREE.Vector3(0, 1.6, 0))
  const haze = useMemo(() => acquireHazeTexture(), [])
  const veilMats = useRef<(THREE.SpriteMaterial | null)[]>([])
  const veilSprites = useRef<(THREE.Sprite | null)[]>([])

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
    const coreLon = 0.65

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

      const inBand = rng() < BAND_FRACTION
      let world: [number, number, number]
      let bulge = 0
      if (inBand) {
        const lon = rng() * Math.PI * 2
        const dLon = Math.atan2(Math.sin(lon - coreLon), Math.cos(lon - coreLon))
        bulge = Math.exp(-dLon * dLon * 1.5)
        const radius = 7 + Math.pow(rng(), 0.62) * 15
        let lat = gaussian() * (0.16 + bulge * 0.1)
        const lane = Math.sin(lon * 3.1 + 0.5) * 0.045
        const lane2 = Math.sin(lon * 6.2 - 0.8) * 0.022
        if (Math.abs(lat - lane) < 0.02 || Math.abs(lat - lane2) < 0.012) {
          lat += (lat >= lane ? 1 : -1) * (0.06 + rng() * 0.05)
        }
        world = bandToWorld(radius, lon, lat)
      } else {
        const radius = 2.5 + Math.pow(rng(), 0.7) * 13.5
        const theta = rng() * Math.PI * 2
        const phi = Math.acos(2 * rng() - 1)
        world = [
          radius * Math.sin(phi) * Math.cos(theta),
          HUB_Y + radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta),
        ]
      }
      galaxy[i * 3] = world[0]
      galaxy[i * 3 + 1] = world[1]
      galaxy[i * 3 + 2] = world[2]

      scratch.copy(BLUE).lerp(GOLD, inBand ? 0.15 + bulge * 0.85 : 0.35)
      if (rng() < (inBand ? 0.07 : 0.04)) scratch.lerp(ROSE, 0.8)
      const dim = inBand ? 0.72 + bulge * 0.4 : 0.55
      colors[i * 3] = scratch.r * dim
      colors[i * 3 + 1] = scratch.g * dim
      colors[i * 3 + 2] = scratch.b * dim

      const sparkle = rng() < 0.03
      sizes[i] = sparkle ? 1.15 + rng() * 0.45 : inBand ? 0.42 + rng() * 0.48 : 0.28 + rng() * 0.4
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

  const veils = useMemo(() => {
    const rng = createRng(44190)
    const list: { position: [number, number, number]; scale: number; color: string; opacity: number }[] = []
    const colors = ['#f4d5a6', '#b9ccf2', '#e6b3ca', '#d5def6']
    for (let i = 0; i < 14; i++) {
      const lon = (i / 14) * Math.PI * 2 + (rng() - 0.5) * 0.2
      const radius = 10 + rng() * 6
      const lat = (rng() - 0.5) * 0.08
      list.push({
        position: bandToWorld(radius, lon, lat),
        scale: 6.5 + rng() * 4.5,
        color: colors[i % colors.length],
        opacity: 0.042 + rng() * 0.034,
      })
    }
    return list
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
      releaseHazeTexture()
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
    const veilOpacity = fade01(0.35, 0.85, eased)
    const veilsVisible = veilOpacity > 0.002
    veilMats.current.forEach((veilMat, index) => {
      const sprite = veilSprites.current[index]
      if (sprite) sprite.visible = veilsVisible
      if (veilMat) veilMat.opacity = veils[index].opacity * veilOpacity
    })
  })

  return (
    <group>
      <points geometry={geometry} frustumCulled={false} renderOrder={6}>
        <shaderMaterial
          ref={material}
          vertexShader={VERT}
          fragmentShader={FRAG}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      {veils.map((veil, index) => (
        <sprite
          key={index}
          ref={(node) => {
            veilSprites.current[index] = node
          }}
          position={veil.position}
          scale={[veil.scale, veil.scale * 0.62, 1]}
          visible={false}
          frustumCulled={false}
          renderOrder={5}
          raycast={() => null}
        >
          <spriteMaterial
            ref={(node) => {
              veilMats.current[index] = node
            }}
            map={haze}
            color={veil.color}
            transparent
            opacity={0}
            fog={false}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      ))}
    </group>
  )
}
