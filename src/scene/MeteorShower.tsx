import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGalaxyStore } from '../store/useGalaxyStore'
import { createRng } from '../textures/canvasKit'

const COUNT = 46
const LIFE = 1.7
const DURATION = 5.2

const VERT = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aDir;
  attribute float aDelay;
  attribute float aLength;
  uniform float uTime;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    float life = clamp((uTime - aDelay) / ${LIFE.toFixed(1)}, 0.0, 1.0);
    vec3 head = aStart + aDir * life * aLength;
    vec3 tail = head - aDir * 0.95;
    vec3 p = mix(tail, head, position.x);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vec3 dirView = normalize((viewMatrix * vec4(aDir, 0.0)).xyz);
    vec2 perp = normalize(vec2(-dirView.y, dirView.x) + vec2(0.0001));
    mv.xy += perp * position.y * (0.02 + 0.03 * position.x);
    vUv = vec2(position.x, position.y + 0.5);
    vFade = sin(life * 3.14159265);
    gl_Position = projectionMatrix * mv;
  }
`

const FRAG = /* glsl */ `
  varying vec2 vUv;
  varying float vFade;
  void main() {
    float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float along = smoothstep(0.0, 0.85, vUv.x);
    float head = smoothstep(0.86, 1.0, vUv.x);
    float a = (across * across * along * 0.7 + head * head * 0.9) * vFade;
    vec3 col = mix(vec3(1.0, 0.82, 0.5), vec3(1.0, 0.96, 0.86), head);
    gl_FragColor = vec4(col * 1.8, a);
  }
`

/** 星座之心点亮时划过整个房间的 5 秒金色流星雨 */
export function MeteorShower() {
  const mesh = useRef<THREE.Mesh>(null)
  const material = useRef<THREE.ShaderMaterial>(null)
  const lastFinale = useRef(0)
  const lastShower = useRef(0)

  const geometry = useMemo(() => {
    const rng = createRng(520)
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.5, 0, 1, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0], 3))
    geo.setIndex([0, 1, 2, 2, 1, 3])
    const starts = new Float32Array(COUNT * 3)
    const dirs = new Float32Array(COUNT * 3)
    const delays = new Float32Array(COUNT)
    const lengths = new Float32Array(COUNT)
    for (let i = 0; i < COUNT; i++) {
      starts[i * 3] = -3.4 + rng() * 6.8
      starts[i * 3 + 1] = 2.7 + rng() * 0.6
      starts[i * 3 + 2] = -3.1 + rng() * 3.6
      const dir = new THREE.Vector3(-0.4 + rng() * 0.55, -0.72 - rng() * 0.2, 0.3 + rng() * 0.45).normalize()
      dirs[i * 3] = dir.x
      dirs[i * 3 + 1] = dir.y
      dirs[i * 3 + 2] = dir.z
      delays[i] = rng() * (DURATION - LIFE)
      lengths[i] = 3.2 + rng() * 2
    }
    geo.setAttribute('aStart', new THREE.InstancedBufferAttribute(starts, 3))
    geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dirs, 3))
    geo.setAttribute('aDelay', new THREE.InstancedBufferAttribute(delays, 1))
    geo.setAttribute('aLength', new THREE.InstancedBufferAttribute(lengths, 1))
    geo.instanceCount = COUNT
    return geo
  }, [])

  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  useFrame((_, delta) => {
    const mat = material.current
    if (!mat || !mesh.current) return
    const { finaleNonce, showerNonce, finaleActive, showerActive, endFinale } = useGalaxyStore.getState()
    mesh.current.visible = finaleActive || showerActive
    if (!mesh.current.visible) return
    // 流星与结尾共用渲染时钟，切到后台再回来也不会直接跳过整场。
    const restart = finaleNonce !== lastFinale.current || showerNonce !== lastShower.current
    lastFinale.current = finaleNonce
    lastShower.current = showerNonce
    const time = mat.uniforms.uTime
    time.value = restart ? 0 : time.value + Math.min(delta, 0.14)
    if (finaleActive && time.value >= DURATION) {
      endFinale()
      mesh.current.visible = false
    }
  })

  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false} visible={false} renderOrder={8}>
      <shaderMaterial
        ref={material}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}
