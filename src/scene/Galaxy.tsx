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

const COUNT = 15000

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
    // 每颗粒子略有不同的起止时间：像魔法流沙一样层层解构，而不是整体平移
    float local = clamp(uMorph * 1.4 - aPhase * 0.4, 0.0, 1.0);
    float e = local * local * (3.0 - 2.0 * local);

    vec3 pos = mix(aTreePos, aGalaxyPos, e);

    // 螺旋涡流：过渡中段最强，绕 Y 轴扭转 + 轻微上升 + 径向散射
    float vortex = sin(e * 3.14159265);
    pos = rotateY(pos, vortex * (2.4 + aPhase * 2.0));
    pos.y += vortex * (0.35 + aPhase * 0.55);
    pos.xz *= 1.0 + vortex * 0.16;

    // 星河态：缓慢流转 + 三维正弦波浪呼吸
    float g = e;
    pos = rotateY(pos, sin(uTime * 0.12 + aPhase * 6.2831) * 0.32 * g);
    pos.x += sin(uTime * 0.42 + pos.z * 1.2 + aPhase * 5.0) * 0.07 * g;
    pos.y += sin(uTime * 0.55 + pos.x * 1.4 + aPhase * 3.0) * 0.06 * g;
    pos.z += cos(uTime * 0.38 + pos.y * 1.6 + aPhase * 4.0) * 0.06 * g;

    // 实体树态：树梢的细碎金尘缓缓上升
    float rise = step(0.82, fract(aPhase * 7.0)) * (1.0 - e);
    pos.y += rise * mod(uTime * (0.05 + aPhase * 0.05) + aPhase * 2.0, 0.35);

    // 拨动星尘：指针（预留手势光标）划过时，附近星尘被温柔推开再回流
    vec3 away = pos - uPointer3D;
    float d = length(away);
    float push = uPointerStrength * exp(-d * d * 1.8) * g;
    pos += normalize(away + vec3(0.0001)) * push * 0.55;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = 0.65 + 0.35 * sin(uTime * (1.2 + aPhase * 2.6) + aPhase * 40.0);
    gl_PointSize = clamp(aSize * (0.8 + 0.4 * twinkle) * uPixelRatio * (30.0 / max(-mv.z, 0.6)), 1.0, 64.0 * uPixelRatio);
    vAlpha = mix(0.2, 0.85, e) * twinkle;
    vColor = mix(vec3(1.0, 0.85, 0.6), aColor, e);
    vSparkle = aSparkle * twinkle;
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
    // 指数柔光核心 + 外圈散景光晕
    float core = exp(-d * d * 10.0);
    float halo = smoothstep(1.0, 0.0, d);
    halo = halo * halo * 0.32;
    // 钻石般的十字微闪高光
    float crossA = max(0.0, 1.0 - abs(uv.x) * 30.0) * max(0.0, 1.0 - abs(uv.y) * 3.4);
    float crossB = max(0.0, 1.0 - abs(uv.y) * 30.0) * max(0.0, 1.0 - abs(uv.x) * 3.4);
    float sparkle = (crossA + crossB) * vSparkle;
    float a = (core + halo) * vAlpha + sparkle * 0.9;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor * (1.0 + sparkle * 0.6), a);
  }
`

const PALETTE = ['#F5D9A6', '#8AB4F8', '#C4B5FD', '#F4B6C2', '#FFF8EC'].map((c) => new THREE.Color(c))
const WEIGHTS = [0.3, 0.22, 0.18, 0.14, 0.16]

const _forward = new THREE.Vector3()
const _center = new THREE.Vector3(0, 1.6, -0.25)
const _plane = new THREE.Plane()
const _hit = new THREE.Vector3()
const _ndc = new THREE.Vector2()

/**
 * 圣诞树 ⇄ 漫天星河：15,000 颗流光粒子在两套预计算坐标之间做螺旋涡流变形。
 * 实体树态时它们是贴合树形的细碎金尘；星河态时化作环绕客厅的双螺旋丝带银河。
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

    for (let i = 0; i < COUNT; i++) {
      // 贴合圣诞树：约两成粒子沿着螺旋灯带分布，其余贴合蓬松锥形树冠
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

      // 星河：两股螺旋丝带 + 一部分低垂掠过镜面地板的星尘 + 少量弥散星雾
      const t = rng()
      const theta = t * Math.PI * 2 * 1.6 + (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.5
      const radius = 2.35 + 0.45 * Math.sin(t * Math.PI * 4 + 0.6) + gaussian() * 0.24
      let gx = radius * Math.cos(theta)
      let gy = 1.55 + 0.75 * Math.sin(t * Math.PI * 3.2 + 0.4) + gaussian() * 0.17
      let gz = radius * Math.sin(theta) * 0.95 - 0.25
      const roll = rng()
      if (roll < 0.14) {
        gy = 0.1 + rng() * 0.55
      } else if (roll < 0.26) {
        gx = (rng() - 0.5) * 7.2
        gy = 0.3 + rng() * 2.8
        gz = (rng() - 0.5) * 6.4 - 0.2
      }
      galaxy[i * 3] = THREE.MathUtils.clamp(gx, -3.7, 3.7)
      galaxy[i * 3 + 1] = gy
      galaxy[i * 3 + 2] = THREE.MathUtils.clamp(gz, -3.2, 3.1)

      // 色彩：香槟金 / 深空淡蓝紫 / 玫瑰星云粉 / 象牙星白
      let pick = rng()
      let colorIndex = 0
      for (let k = 0; k < WEIGHTS.length; k++) {
        pick -= WEIGHTS[k]
        if (pick <= 0) {
          colorIndex = k
          break
        }
      }
      const c = PALETTE[colorIndex]
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b

      const sparkle = rng() < 0.035
      sizes[i] = sparkle ? 1.2 + rng() * 0.7 : 0.5 + rng() * 0.75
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

  // 星河展开时窗外自动切到极光夜，凝聚回树后恢复原来的天色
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
    const eased = smooth01(galaxyMorph.progress)
    galaxyMorph.value = eased

    mat.uniforms.uTime.value = state.clock.getElapsedTime()
    mat.uniforms.uMorph.value = eased
    mat.uniforms.uPixelRatio.value = state.gl.getPixelRatio()

    // 指针映射到 3D 空间：与相机视线垂直、穿过客厅中心的平面上的交点
    _forward.set(0, 0, -1).applyQuaternion(state.camera.quaternion)
    _plane.setFromNormalAndCoplanarPoint(_forward, _center)
    // 指针或手势光标（隔空挥手同样能拨动星尘）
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
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
