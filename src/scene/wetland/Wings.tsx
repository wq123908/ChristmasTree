import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, BufferGeometry, MathUtils, Vector3, type Mesh, type ShaderMaterial } from 'three'

const TAU = 2 * Math.PI
const { lerp, smoothstep } = MathUtils

// 一只鹤共用一个网格。正面朝局部 -Z，X 沿翼展，flight 标记需要随翅膀变形的点。
function craneGeometry() {
  const positions: number[] = []
  const colors: number[] = []
  const flight: number[] = []
  const indices: number[] = []
  const vertex = (x: number, y: number, z: number, color: Color, light: number, wing = 0) => {
    positions.push(x, y, z)
    colors.push(color.r * light, color.g * light, color.b * light)
    flight.push(wing)
  }
  function surface(rows: number, cols: number, point: (row: number, col: number) => void) {
    const base = flight.length
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= cols; col++) {
        point(row, col)
        if (row < rows && col < cols) {
          const a = base + row * (cols + 1) + col
          const b = a + cols + 1
          indices.push(a, b, b + 1, a, b + 1, a + 1)
        }
      }
    }
  }

  const white = new Color(0.7, 0.91, 1.05)
  const frost = new Color(0.42, 0.63, 0.8)
  const ink = new Color(0.022, 0.042, 0.067)
  const ash = new Color(0.1, 0.15, 0.2)
  const crown = new Color(0.65, 0.096, 0.035)
  const ivory = new Color(0.55, 0.43, 0.245)
  const black = new Color(0.004, 0.007, 0.014)

  // 顺着躯干、长颈和喙的中线逐段放样。蓝白背光和腹部的冷色反光直接烘进顶点。
  type Section = [z: number, y: number, rx: number, ry: number, tint: Color]
  function loft(sections: Section[], x = 0, count = 12) {
    surface(sections.length - 1, count, (r, c) => {
      const [z, y, w, h, tint] = sections[r]
      const angle = c * TAU / count
      const lift = Math.sin(angle)
      const light = 0.29 + 0.91 * smoothstep(lift, -0.92, 1)
      vertex(x + Math.cos(angle) * w, y + lift * h, z, tint, light)
    })
  }
  loft([
    [-0.31, 0.018, 0.044, 0.044, frost], [-0.252, 0.003, 0.082, 0.085, white],
    [-0.16, -0.012, 0.119, 0.116, white], [-0.03, -0.014, 0.135, 0.124, white],
    [0.105, -0.008, 0.119, 0.097, white], [0.22, 0.006, 0.087, 0.063, frost],
    [0.33, 0.011, 0.062, 0.027, white], [0.409, -0.008, 0.029, 0.003, frost],
  ], 0, 18)
  loft([
    [-0.218, 0.024, 0.06, 0.06, white], [-0.34, 0.026, 0.043, 0.04, white],
    [-0.47, 0.025, 0.032, 0.033, white], [-0.565, 0.037, 0.028, 0.03, frost],
    [-0.68, 0.065, 0.027, 0.028, ash], [-0.726, 0.064, 0.033, 0.03, ink],
  ])
  loft([
    [-0.681, 0.064, 0.023, 0.029, white], [-0.716, 0.077, 0.04, 0.045, white],
    [-0.755, 0.078, 0.042, 0.047, white], [-0.789, 0.071, 0.036, 0.036, ivory],
    [-0.809, 0.066, 0.018, 0.02, ash],
  ], 0, 16)
  loft([
    [-0.711, 0.116, 0.008, 0.002, crown], [-0.742, 0.119, 0.023, 0.01, crown],
    [-0.775, 0.11, 0.012, 0.004, crown],
  ], 0, 8)
  loft([
    [-0.786, 0.067, 0.02, 0.019, ivory], [-0.831, 0.067, 0.015, 0.016, ivory],
    [-0.982, 0.063, 0.001, 0.001, ash],
  ], 0, 8)

  for (const side of [-1, 1]) {
    loft([
      [-0.764, 0.082, 0.001, 0.001, black], [-0.772, 0.082, 0.006, 0.008, black],
      [-0.78, 0.082, 0.001, 0.001, black],
    ], side * 0.038, 8)
    loft([
      [0.09, -0.054, 0.03, 0.04, frost], [0.222, -0.073, 0.017, 0.016, ash],
      [0.438, -0.108, 0.012, 0.012, ink], [0.474, -0.113, 0.016, 0.016, ash],
      [0.511, -0.115, 0.011, 0.011, ink], [0.853, -0.123, 0.009, 0.009, ash],
      [0.881, -0.127, 0.012, 0.012, ink], [0.996, -0.135, 0.002, 0.003, ink],
    ], side * 0.035, 7)

    // 羽片有弧形羽轴、两侧羽瓣和收尖的分叉，每层只在根部相交。
    function feather(x: number, z: number, tx: number, tz: number, width: number, order: number, covert = false) {
      const length = Math.hypot(tx - x, tz - z)
      const nx = (z - tz) / length
      const nz = (tx - x) / length
      const tint = new Color()
      surface(7, 4, (r, c) => {
        const t = r / 7
        const vane = (c - 2) / 2
        const taper = Math.pow(Math.max(0, 1 - t ** (covert ? 4 : 2.4)), 0.62)
        const offset = width * (vane * taper + 0.23 * Math.sin(t * Math.PI))
        const px = lerp(x, tx, t) + nx * offset
        const pz = lerp(z, tz, t) + nz * offset
        const py = (covert ? 0.073 : 0.047) - 0.057 * t * t + (1 - Math.abs(vane)) * taper * 0.006 + order * 0.0006
        if (covert) tint.copy(white).lerp(frost, t * 0.7)
        else tint.copy(frost).lerp(ink, smoothstep(t, 0.1, 0.66))
        vertex(side * px, py, pz, tint, (1 - 0.19 * Math.abs(vane)) * (0.94 + 0.07 * Math.sin(order * 7)), side)
      })
    }
    for (let i = 0; i < 12; i++) {
      const f = i / 11
      feather(0.09 + 0.53 * f, -0.008, 0.15 + 0.72 * f, 0.328 - 0.12 * f + 0.034 * Math.sin(f * Math.PI), 0.054, i)
    }
    for (let i = 0; i < 10; i++) {
      const f = i / 9
      feather(0.575 + 0.08 * f, -0.19 * f,
        0.91 + 0.36 * Math.sin(f * 2.16), 0.196 - 0.501 * f, 0.055 - 0.019 * f, 12 + i)
    }
    for (let i = 0; i < 16; i++) {
      const f = i / 15
      feather(0.076 + 0.57 * f, -0.097 - 0.091 * f, 0.11 + 0.744 * f,
        0.202 - 0.32 * f * f, 0.044, i, true)
    }

    // 隆起的前缘连接肩、肘、腕，末端逐渐收窄。
    surface(16, 8, (i, j) => {
      const t = i / 16
      const chord = j / 8
      const x = 0.067 + 0.688 * t
      const z = -0.194 - 0.055 * t + 0.041 * Math.sin(TAU * t) + (0.326 - 0.225 * t ** 3) * chord
      const y = 0.052 + 0.045 * Math.sin(chord * Math.PI) * (1 - 0.64 * t)
      vertex(side * x, y, z, white, 0.78 + 0.54 * (1 - chord) ** 3, side)
    })
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aPlumage', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('flight', new Float32BufferAttribute(flight, 1))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

const VERT = /* glsl */ `
  attribute float flight;
  attribute vec3 aPlumage;
  uniform float phase;
  uniform float effort;
  varying vec3 light;
  vec2 segment(float lengthAlong, float angle) {
    return lengthAlong * vec2(cos(angle), sin(angle));
  }
  void main() {
    vec3 p = position;
    light = aPlumage;
    if (flight != 0.0) {
      // 下扑伸展，上抬略微收腕。腕和翼尖依次滞后，羽端留有气流带来的扭转。
      float span = max(abs(p.x) - 0.065, 0.0);
      float fold = effort * max(0.0, cos(phase));
      float shoulder = 0.145 + effort * (0.68 * sin(phase) - 0.09);
      float elbow = 0.12 + effort * 0.81 * sin(phase - 0.29);
      float wrist = -0.12 + effort * 0.87 * sin(phase - 0.66) - 0.34 * fold;
      float outer = max(0.0, span - 0.57);
      vec2 arc = segment(min(span, 0.27), shoulder)
               + segment(clamp(span - 0.27, 0.0, 0.30), elbow)
               + segment(outer * (1.0 - 0.18 * fold), wrist);
      p.x = flight * (0.065 + arc.x);
      p.y += arc.y + 0.16 * p.z * span * effort * cos(phase - 0.46)
                   - outer * outer * (0.13 + 0.2 * effort * cos(phase));
      p.z += outer * 0.47 * fold;
      light *= 0.87 + 0.19 * sin(shoulder + 0.28);
    }
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    float haze = 0.88 * smoothstep(13.0, 48.0, length(view.xyz));
    light = mix(light, vec3(0.049, 0.098, 0.145), haze);
    gl_Position = projectionMatrix * view;
  }
`
const FRAG = /* glsl */ `
  varying vec3 light;
  void main() { gl_FragColor = vec4(light, 1.0); }
`

// 闭合航线按弧长取样。第二只错开半个身位的高度，在第一只的右后方伴飞。
const route = new CatmullRomCurve3([
  [6.6, 2.82, -8.55], [0, 2.32, -7.7], [-7.9, 3.05, -10.4],
  [-15, 5.56, -17.2], [-18, 8.9, -30], [-8, 11.2, -41],
  [8, 10.1, -43], [21, 8.8, -31], [20, 6.6, -18], [14.2, 4.35, -12],
].map((v) => new Vector3(...v)), true)
const distance = route.getLength()

function Crane({ geometry, mate, active }: { geometry: BufferGeometry; mate: number; active: boolean }) {
  const mesh = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null)
  const time = useRef(0)
  const uniforms = useMemo(() => ({ phase: { value: 0 }, effort: { value: 1 } }), [])
  const forward = useMemo(() => new Vector3(), [])
  useFrame((_, delta) => {
    const bird = mesh.current
    if (!bird) return
    time.current = active ? time.current + Math.min(delta, 0.1) : 0
    const t = time.current
    const u = MathUtils.euclideanModulo((t * 3.32 - mate * 3.14) / distance, 1)
    route.getPointAt(u, bird.position)
    route.getTangentAt(u, forward)
    const phase = TAU * (0.85 + 0.03 * mate) * t + 2.28 * mate + 2.97 + 0.12 * Math.sin(1.1 * t)
    const effort = 0.065 + 0.935 * smoothstep(Math.cos(0.64 * t - 0.94 + mate * 0.22), -0.55, 0.24)
    bird.material.uniforms.phase.value = phase
    bird.material.uniforms.effort.value = effort
    bird.position.x -= forward.z * mate * 1.12
    bird.position.z += forward.x * mate * 1.12
    bird.position.y += mate * 0.72 - 0.045 * effort * Math.sin(phase - 0.5)
    const bank = -0.15 + 0.09 * Math.sin(TAU * u * 3 + mate * 0.79)
    bird.rotation.set(Math.asin(forward.y), Math.atan2(-forward.x, -forward.z), bank, 'YXZ')
  })
  return (
    <mesh ref={mesh} geometry={geometry} scale={1 - mate * 0.045}>
      <shaderMaterial uniforms={uniforms} vertexShader={VERT} fragmentShader={FRAG} side={DoubleSide} />
    </mesh>
  )
}

export function Wings({ active }: { active: boolean }) {
  const geometry = useMemo(craneGeometry, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <group>
      <Crane geometry={geometry} mate={0} active={active} />
      <Crane geometry={geometry} mate={1} active={active} />
    </group>
  )
}
