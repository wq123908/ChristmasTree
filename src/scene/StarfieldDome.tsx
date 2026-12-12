import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng } from '../textures/canvasKit'
import { galaxyMorph } from './galaxyState'

const COUNT = 3500

const VERT = /* glsl */ `
  attribute float aSize;
  attribute float aBright;
  attribute float aPhase;
  uniform float uTime;
  uniform float uFade;
  uniform float uPixelRatio;
  varying float vBright;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.82 + 0.18 * sin(uTime * (0.35 + aPhase * 0.8) + aPhase * 20.0);
    gl_PointSize = clamp(aSize * twinkle * uPixelRatio * (90.0 / max(-mv.z, 1.0)), 0.6, 7.0 * uPixelRatio);
    vBright = aBright;
    vAlpha = uFade * twinkle;
    gl_Position = projectionMatrix * mv;
  }
`

const FRAG = /* glsl */ `
  varying float vBright;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 22.0);
    float rayH = exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 5.5);
    float rayV = exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 5.5);
    float flare = (rayH + rayV) * vBright * 0.35;
    float a = (core + flare) * vAlpha;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(0.78, 0.84, 0.96), vec3(1.0, 0.96, 0.9), vBright);
    gl_FragColor = vec4(col, min(a, 0.9));
  }
`

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** 半径 85–140m 的深空天球：星等幂律，绝大多数是针尖，约 3% 带极短星芒 */
export function StarfieldDome() {
  const points = useRef<THREE.Points>(null)
  const material = useRef<THREE.ShaderMaterial>(null)

  const geometry = useMemo(() => {
    const rng = createRng(88021)
    const pos = new Float32Array(COUNT * 3)
    const size = new Float32Array(COUNT)
    const bright = new Float32Array(COUNT)
    const phase = new Float32Array(COUNT)
    for (let i = 0; i < COUNT; i++) {
      const radius = 85 + Math.pow(rng(), 0.55) * 55
      const theta = rng() * Math.PI * 2
      const phi = Math.acos(2 * rng() - 1)
      pos[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = 1.6 + radius * Math.cos(phi)
      pos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
      const isBright = rng() < 0.03
      const mag = Math.pow(rng(), 3.4)
      size[i] = isBright ? 2.4 + rng() * 1.1 : 0.35 + mag * 0.85
      bright[i] = isBright ? 1 : 0
      phase[i] = rng()
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    geo.setAttribute('aBright', new THREE.BufferAttribute(bright, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    return geo
  }, [])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFade: { value: 0 },
      uPixelRatio: { value: 1 },
    }),
    [],
  )

  useEffect(() => {
    return () => {
      geometry.dispose()
    }
  }, [geometry])

  useFrame(({ clock, gl }) => {
    const mat = material.current
    if (!mat) return
    const fade = smoothstep(0.45, 0.95, galaxyMorph.value)
    mat.uniforms.uTime.value = clock.getElapsedTime()
    mat.uniforms.uFade.value = fade
    mat.uniforms.uPixelRatio.value = gl.getPixelRatio()
    if (points.current) points.current.visible = fade > 0.002
  })

  return (
    <points ref={points} geometry={geometry} visible={false} frustumCulled={false} renderOrder={2}>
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
