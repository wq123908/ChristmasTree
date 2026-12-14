import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { panels, useCurtainProgress } from './curtainMotion'
import { galaxyMorph } from './galaxyState'

/** 与客厅的月光方向平行，沿四扇玻璃在室内形成散射光。 */
const moon = new THREE.Vector3(-3.4, -4.7, 11)

function windowRays() {
  const vertices: number[] = []
  const uv: number[] = []
  const coverage: number[] = []
  const indices: number[] = []
  const height = 2.98
  const floor = moon.clone().multiplyScalar(height / -moon.y)
  for (const { anchor, end, bundle } of panels) {
    const mid = anchor < 0 ? -2.75 : 2.15
    const limits = [anchor, mid, end]
    for (let pane = 0; pane < 2; pane++) {
      const k = vertices.length / 3
      for (const t of [0, 1]) {
        for (const edge of [0, 1]) {
          const x = limits[pane + edge]
          vertices.push(x + floor.x * t, height * (1 - t), -3.40 + floor.z * t)
          uv.push(edge, t)
          // 保留每束光在窗上的入射位置，使展开的窗纱依次盖住各束光。
          coverage.push(Math.abs(x - anchor), bundle, Math.abs(end - anchor))
        }
      }
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('coverage', new THREE.Float32BufferAttribute(coverage, 3))
  geo.setIndex(indices)
  return geo
}

const vertex = /* glsl */ `
  attribute vec3 coverage;
  uniform float drawn;
  varying vec2 vUv;
  varying float aperture;
  varying float worldX;
  void main() {
    vUv = uv;
    aperture = coverage.x - mix(coverage.y, coverage.z, drawn);
    worldX = position.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`

const fragment = /* glsl */ `
  uniform float time;
  uniform float opacity;
  varying vec2 vUv;
  varying float aperture;
  varying float worldX;
  void main() {
    float edge = smoothstep(.015, .36, min(vUv.x, 1. - vUv.x));
    float along = smoothstep(.0, .14, vUv.y) * pow(1. - vUv.y, 1.4);
    float shimmer = .82 + .18 * sin(time * .45 + worldX * 6.);
    float sheer = .29 + .71 * smoothstep(-.085, .085, aperture);
    float wall = 1. - smoothstep(3.65, 3.95, abs(worldX));
    gl_FragColor = vec4(vec3(.6, .73, 1.), edge * along * shimmer * sheer * wall * opacity);
  }
`

export function LightShafts() {
  const geometry = useMemo(windowRays, [])
  const progress = useCurtainProgress()
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment,
    uniforms: { time: { value: 0 }, drawn: { value: 0 }, opacity: { value: 0.105 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    forceSinglePass: true, blending: THREE.AdditiveBlending,
  }), [])
  useFrame(({ clock }) => {
    material.uniforms.time.value = clock.elapsedTime
    material.uniforms.drawn.value = progress.current
    material.uniforms.opacity.value = 0.105 * (1 - THREE.MathUtils.smoothstep(galaxyMorph.value, 0.1, 0.68))
  })
  return <mesh geometry={geometry} material={material} renderOrder={5} />
}
