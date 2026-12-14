import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useAmbienceStore, type SkyMode } from '../store/useAmbienceStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'
import { createRng } from '../textures/canvasKit'
import { advanceMorph } from './galaxyState'
import { arrival } from './arrival'
import { gesturePointer } from './gestureInput'
import { TREE } from './layout'
import { FOLIAGE, radiusAt, Y_BASE } from './treeShape'
import { DUST_RIPPLE, dustPointer, onStarfield } from './starfield'

const COUNT = 24000
const BAND_COUNT = 15600
const SKY_COUNT = 20800

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  ${DUST_RIPPLE}
  uniform float uPixelRatio;
  uniform float uTreePower;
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

    vec3 pos = mix(position, aGalaxyPos, e);

    float vortex = sin(e * 3.14159265);
    pos = rotateY(pos, vortex * (2.4 + aPhase * 2.0));
    pos.y += vortex * (0.35 + aPhase * 0.55);
    pos.xz *= 1.0 + vortex * 0.16;

    float g = e;
    pos = rotateY(pos, sin(uTime * 0.08 + aPhase * 6.2831) * mix(0.018, 0.09, step(0.5, aLayer)) * g);
    pos.x += sin(uTime * 0.28 + pos.z * 0.35 + aPhase * 5.0) * 0.08 * g;
    pos.y += sin(uTime * 0.33 + pos.x * 0.4 + aPhase * 3.0) * 0.06 * g;
    pos.z += cos(uTime * 0.24 + pos.y * 0.35 + aPhase * 4.0) * 0.08 * g;

    float rise = step(0.82, fract(aPhase * 7.0)) * (1.0 - e);
    pos.y += rise * mod(uTime * (0.05 + aPhase * 0.05) + aPhase * 2.0, 0.35);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mv.z, 0.2);
    vec4 clip = projectionMatrix * mv;
    float push = ripple(clip, smoothstep(0.75, 1.0, g));
    float twinkle = 0.82 + 0.18 * sin(uTime * (0.55 + aPhase * 1.1) + aPhase * 40.0);
    float isNear = step(1.5, aLayer);
    float treeSize = clamp((0.8 + aPhase * 1.4) * twinkle * uPixelRatio * (38.0 / dist), 1.15, 4.8 * uPixelRatio);
    float skySize = aSize * (aLayer < 0.5 ? 60.0 : isNear > 0.5 ? 11.0 : 25.0) / dist;
    skySize = clamp(skySize, 1.65, 20.0) * uPixelRatio * (0.92 + 0.08 * twinkle);
    gl_PointSize = mix(treeSize, skySize, g) * (1.0 + 0.65 * push);
    float light = mix(0.22, 0.66, aSparkle) + 0.12 * isNear;
    float treeAlpha = aLayer < 0.5 ? 0.18 * uTreePower : 0.0;
    vAlpha = mix(treeAlpha, light, g) * twinkle * mix(1.0, smoothstep(0.7, 3.0, dist), g);
    vColor = mix(vec3(1.0, 0.86, 0.62), aColor * (1.0 + 1.8 * push + aSparkle), g);
    vSparkle = aSparkle * g;
    gl_Position = clip;
  }
`

const FRAG = /* glsl */ `
  uniform float uMorph;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * mix(16.0, 5.5 + 18.0 * vSparkle, uMorph));
    core += exp(-d * d * 3.8) * 0.12 * uMorph;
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

/**
 * 圣诞树螺旋解构成与天球银河对齐的近中景星海。
 * 银心与主带斜贯正前方，暗尘裂缝留在带内，玩家移动时有前后视差。
 */
export function Galaxy() {
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const previousSky = useRef<SkyMode | null>(null)
  const material = useRef<THREE.ShaderMaterial>(null)
  const canvas = useThree((s) => s.gl.domElement)
  const lastMove = useRef(-Infinity)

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
    const point = new THREE.Vector3()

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

      const roll = rng()
      const angle = rng() * Math.PI * 2
      const spread = rng() + rng() + rng() - 1.5
      if (i < BAND_COUNT) {
        const lon = rng() < 0.8 ? (rng() - 0.5) * 2.8 : angle
        const lane = 0.042 * Math.sin(9 * lon) + (rng() < 0.52 ? 0.052 : -0.052)
        onStarfield(point, lon, lane + spread * (rng() < 0.7 ? 0.14 : 0.36), 42 + rng() * 42)
        sizes[i] = 1.6 + 2.5 * rng() ** 3
        sparkles[i] = rng() < 0.035 ? 1 : 0
      } else if (i < SKY_COUNT) {
        point.setFromSphericalCoords(10 + rng() * 30, Math.acos(2 * rng() - 1), angle)
        point.y += 1.6
        layers[i] = 1
        sizes[i] = 1.7 + 4.8 * rng() ** 3
        sparkles[i] = rng() < 0.08 ? 1 : 0
      } else {
        // 从树梢飞出的近景暖光，沿起伏的弧线从观察者身边掠过。
        const r = 5.5 + rng() * 10
        const height = -0.19 * Math.cos(angle) + 0.095 * Math.sin(3 * angle + r * 0.16)
        point.set(r * Math.sin(angle), 1.6 + r * (height + spread * 0.18), -r * Math.cos(angle))
        layers[i] = 2
        sizes[i] = 2.1 + 7.4 * rng() ** 4
        sparkles[i] = rng() < 0.16 ? 1 : 0
      }
      if (sparkles[i]) sizes[i] *= 2.2
      point.toArray(galaxy, i * 3)
      if (i >= SKY_COUNT) scratch.copy(roll < 0.66 ? GOLD : roll < 0.86 ? ROSE : DIAMOND)
      else scratch.copy(roll < 0.4 ? DIAMOND : roll < 0.7 ? SEA : roll < 0.85 ? ROSE : GOLD)
      scratch.toArray(colors, i * 3)
      phases[i] = rng()
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(tree, 3))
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
      uPointer: { value: new THREE.Vector3() },
      uPixelRatio: { value: 1 },
      uTreePower: { value: 0 },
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
    canvas.addEventListener('pointermove', onMove)
    return () => canvas.removeEventListener('pointermove', onMove)
  }, [canvas])

  useFrame((state, delta) => {
    const mat = material.current
    if (!mat) return
    const dt = Math.min(delta, 0.05)
    const { isGalaxyMode, phase } = useSceneStore.getState()
    const eased = advanceMorph(isGalaxyMode, delta)
    // 树形阶段只有第一层粒子可见，亮灯前连这一层也不必提交。
    geometry.setDrawRange(0, eased > 0 ? COUNT : arrival.tree > 0 ? BAND_COUNT : 0)

    mat.depthTest = eased < 0.09 || eased > 0.74
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uMorph.value = eased
    mat.uniforms.uPixelRatio.value = state.gl.getPixelRatio()
    mat.uniforms.uTreePower.value = arrival.tree

    const pointer = gesturePointer.active ? gesturePointer : state.pointer
    const active =
      isGalaxyMode && phase === 'explore' && !useInteractionStore.getState().modal &&
      (gesturePointer.active || performance.now() - lastMove.current < 420)
    const follow = dustPointer.z < 0.01 ? 1 : 1 - Math.exp(-16 * dt)
    dustPointer.x += (pointer.x - dustPointer.x) * follow
    dustPointer.y += (pointer.y - dustPointer.y) * follow
    dustPointer.z += ((active ? 1 : 0) - dustPointer.z) * (1 - Math.exp(-6 * dt))
    mat.uniforms.uPointer.value.copy(dustPointer)
  }, -2)

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={14}>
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
