import { useMemo, useRef } from 'react'
import { galaxyMorph } from './galaxyState'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/** 月光方向（与 Lighting 中的方向光一致） */
const MOON_DIR = new THREE.Vector3(-3.4, -6.2, 11).normalize()

const SHAFT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SHAFT_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float edge = smoothstep(0.0, 0.38, vUv.x) * smoothstep(1.0, 0.62, vUv.x);
    float along = smoothstep(0.0, 0.1, vUv.y) * pow(1.0 - vUv.y, 1.3);
    float shimmer = 0.72 + 0.28 * sin(uTime * 0.45 + uSeed + vUv.x * 5.0);
    float a = edge * along * shimmer * uOpacity;
    gl_FragColor = vec4(vec3(0.6, 0.73, 1.0), a);
  }
`

/** 丁达尔窗光光束：柔和半透明的体积光锥，从落地窗斜洒进客厅 */
export function LightShafts() {
  const materials = useRef<THREE.ShaderMaterial[]>([])

  const shafts = useMemo(() => {
    const panes = [0.8, 1.6, 2.4, 3.2]
    const width = 0.7
    const z = -3.46
    return panes.map((x, i) => {
      const top = new THREE.Vector3(x, 2.85, z)
      const toFloor = (p: THREE.Vector3) => p.clone().addScaledVector(MOON_DIR, p.y / -MOON_DIR.y)
      const a = new THREE.Vector3(x - width / 2, top.y, z)
      const b = new THREE.Vector3(x + width / 2, top.y, z)
      const a2 = toFloor(a)
      const b2 = toFloor(b)
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, a2.x, a2.y, a2.z, b2.x, b2.y, b2.z], 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2))
      geo.setIndex([0, 2, 1, 1, 2, 3])
      return { geo, uniforms: { uTime: { value: 0 }, uSeed: { value: i * 1.7 }, uOpacity: { value: 0.13 } } }
    })
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const opacity = 0.13 * (1 - 0.85 * galaxyMorph.value)
    materials.current.forEach((mat) => {
      if (!mat) return
      mat.uniforms.uTime.value = t
      mat.uniforms.uOpacity.value = opacity
    })
  })

  return (
    <group>
      {shafts.map((shaft, i) => (
        <mesh key={i} geometry={shaft.geo} renderOrder={5}>
          <shaderMaterial
            ref={(mat) => {
              if (mat) materials.current[i] = mat
            }}
            vertexShader={SHAFT_VERT}
            fragmentShader={SHAFT_FRAG}
            uniforms={shaft.uniforms}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}
