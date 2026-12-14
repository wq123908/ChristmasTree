import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createRng, valueNoise } from '../../textures/canvasKit'

// 方位角从正前方起算。山谷给极光和倒影留出开口，右侧主峰与左边月光呼应。
const skyline = [
  [-180, 12], [-169, 18], [-158, 11], [-138, 7], [-123, 14], [-118, 12],
  [-109, 21], [-99, 13], [-84, 16], [-75, 9], [-59, 6], [-42, 13],
  [-37, 19], [-34, 15], [-29, 21], [-26, 18], [-19, 14], [-12, 8],
  [-7, 10], [0, 6], [7, 8], [14, 16], [16, 15], [21, 27], [23, 22],
  [27, 24], [34, 14], [40, 18], [49, 12], [64, 8], [75, 17], [79, 15],
  [82, 21], [102, 10], [119, 6], [135, 18], [140, 15], [154, 21], [168, 8], [180, 12],
]

function summit(angle: number) {
  const a = (angle + 540) % 360 - 180
  let i = 1
  while (a > skyline[i][0]) i++
  const [left, low] = skyline[i - 1]
  const [right, high] = skyline[i]
  return THREE.MathUtils.lerp(low, high, (a - left) / (right - left))
}

// 三层实体山体由同一网格绘制。每层向内展开的坡面独立起伏，切出从峰顶延伸到湖岸的山脊与暗沟。
function alpineTerrain() {
  const lamps: number[] = []
  const rng = createRng(122519)
  const layers = [
    { radius: 108, depth: 27, offset: 0, height: 1, columns: 1536, rows: 14 },
    { radius: 83, depth: 23, offset: 74, height: 0.49, columns: 1024, rows: 9 },
    { radius: 59, depth: 15, offset: -58, height: 0.21, columns: 768, rows: 5 },
  ]
  const count = layers.reduce((sum, l) => sum + l.columns * (l.rows + 1), 0)
  const positions = new Float32Array(count * 3)
  const land = new Float32Array(count * 3)
  const indices = new Uint16Array(layers.reduce((sum, l) => sum + l.columns * l.rows * 6, 0))
  const settlements = [-142, -78, -12, 17, 92, 127]
  let vertex = 0, index = 0
  layers.forEach(({ radius, depth, offset, height, columns, rows }, layer) => {
    const start = vertex
    for (let i = 0; i < columns; i++) {
      const angle = i * 360 / columns - 180
      const x = Math.sin(angle * Math.PI / 180)
      const z = -Math.cos(angle * Math.PI / 180)
      const noise = (f: number, drift = 0) =>
        valueNoise(x * f + drift * z, z * f - drift * x, 821 + layer) - 0.5
      const base = summit(angle + offset)
      const crest = base + 5.8 * noise(19) + 3.7 * noise(43) + 2.3 * noise(90) + 1.1 * noise(202)
      const ridge = radius + 7 * noise(7) + 3.2 * noise(16)
      const bend = noise(23) * 8
      for (let j = 0; j <= rows; j++) {
        const t = j / rows
        const r = ridge - (1 - t) * depth
        const warp = bend * (1 - t) + 0.5 * noise(36, t * 2)
        const gully = 6.2 * noise(35, warp) + 3.5 * noise(68, warp * 2) + 1.3 * noise(137, warp * 4)
        const relief = gully * (1 - t) * t * 3.2
        const h = Math.max(0, crest * t * (0.52 + 0.48 * t) + relief) * height - (1 - t) * 0.85
        const p = vertex * 3
        positions[p] = x * r
        positions[p + 1] = h
        positions[p + 2] = z * r
        land[p] = t
        land[p + 1] = layer * 0.5
        land[p + 2] = gully * 0.15
        if (j < rows) {
          const b = start + ((i + 1) % columns) * (rows + 1) + j
          indices[index++] = vertex
          indices[index++] = b
          indices[index++] = vertex + 1
          indices[index++] = vertex + 1
          indices[index++] = b
          indices[index++] = b + 1
        }
        vertex++
        if (layer === 2 && j === 3 && h > 0.15 && settlements.some(a => Math.abs(angle - a) < 1.75) && rng() < 0.42) {
          // 山脚村落中成对的暖窗。贴近地表，方向沿山脊切线。
          const windows = rng() > 0.4 ? 2 : 1
          for (let k = 0; k < windows; k++) {
            lamps.push(x * (r - 0.5) - z * k * 0.14, h + 0.16, z * (r - 0.5) + x * k * 0.14)
          }
        }
      }
    }
  })
  const terrain = new THREE.BufferGeometry()
  terrain.setIndex(new THREE.BufferAttribute(indices, 1))
  terrain.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  terrain.setAttribute('aLand', new THREE.BufferAttribute(land, 3))
  terrain.computeVertexNormals()
  const village = new THREE.BufferGeometry()
  village.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3))
  return { terrain, village }
}

// 小型可平铺噪声贴图，岩壁纹理在远处和水面倒影中由 mipmap 抑制闪烁。
function rockNoise() {
  const rng = createRng(1278)
  const samples = new Uint8Array(128 * 128)
  for (let i = 0; i < samples.length; i++) samples[i] = rng() * 256
  const texture = new THREE.DataTexture(samples, 128, 128, THREE.RedFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const VERT = /* glsl */ `
  attribute vec3 aLand;
  varying vec3 vPosition, vNormal, vLand;
  void main() {
    vPosition = position;
    vNormal = normal;
    vLand = aLand;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FRAG = /* glsl */ `
  uniform sampler2D uRock;
  varying vec3 vPosition, vNormal, vLand;

  float stone(vec2 uv) {
    return texture2D(uRock, uv * (1.0 / 128.0)).r - 0.5;
  }

  void main() {
    float t = vLand.x;
    float nearRange = vLand.y;
    float h = max(0.0, vPosition.y);
    vec3 face = normalize(cross(dFdx(vPosition), dFdy(vPosition)));
    vec3 n = normalize(mix(vNormal, face, 0.39));
    vec3 moon = normalize(vec3(-0.45, 0.34, -0.82));
    float light = max(0.0, dot(n, moon));
    float sky = clamp(n.y, 0.0, 1.0);

    // 山岩的节理与积雪边缘沿同一组弯折的冰蚀沟分布。
    float azimuth = atan(vPosition.x, -vPosition.z) * (512.0 / 6.2831853);
    vec2 uv = vec2(azimuth + 0.42 * h, h * 0.72 - 2.0 * t);
    uv.x += 1.7 * stone(uv * 0.25) + 0.8 * stone(uv);
    float fissure = abs(stone(uv * vec2(2.0, 0.84)));
    float crag = 0.52 * stone(uv * 4.0) + 0.3 * stone(uv * 8.0) + 0.18 * stone(uv * 16.0);
    float rock = 0.84 + 0.9 * crag - 0.72 * fissure + 0.2 * vLand.z;
    float frost = sky + 0.36 * t + 0.74 * crag - 0.49 * fissure;
    float snow = smoothstep(0.76, 0.95, frost) * smoothstep(4.8, 13.5, h + crag * 5.0);
    float rim = smoothstep(0.966, 1.0, t) * (0.48 + 0.9 * crag);

    vec3 shale = vec3(0.009, 0.018, 0.042) * (0.58 + 0.58 * sky + 1.6 * light);
    vec3 ice = vec3(0.053, 0.101, 0.173) * (0.54 + 0.62 * sky);
    ice += vec3(0.29, 0.45, 0.53) * light;
    vec3 color = mix(shale, ice, snow) * max(0.24, rock);
    color += vec3(0.073, 0.14, 0.17) * rim * (0.24 + light + snow);

    // 月光自左侧掠过峰顶，低处的青蓝雾带将三重山峦分开。
    float moonHalo = pow(max(0.0, dot(normalize(vPosition), moon)), 13.0);
    float farRange = 1.0 - nearRange;
    float mist = exp(-0.25 * h) * (0.89 + 0.36 * stone(uv * 0.25));
    color *= 1.0 - 0.63 * nearRange;
    color += vec3(0.013, 0.031, 0.059) * farRange;
    color += vec3(0.03, 0.077, 0.093) * mist * (0.27 + 0.9 * farRange);
    color += vec3(0.045, 0.083, 0.095) * moonHalo * (0.28 + 0.72 * farRange);
    gl_FragColor = vec4(color, 1.0);
  }
`

const LAMP_VERT = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(410.0 / gl_Position.w, 4.0, 12.0);
  }
`
const LAMP_FRAG = /* glsl */ `
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = dot(p, p);
    float glow = 3.2 * exp(-51.0 * r) + 0.22 * exp(-5.5 * r);
    gl_FragColor = vec4(vec3(1.0, 0.43, 0.14) * glow, 1.0);
  }
`

// 仅在首次抵达时计算地形。退出后释放 GPU 资源，保留静态顶点供下次重访。
let ranges: ReturnType<typeof alpineTerrain> | undefined

export function AlpineHorizon() {
  const { terrain, village } = ranges ??= alpineTerrain()
  const uniforms = useMemo(() => ({ uRock: { value: rockNoise() } }), [])
  useEffect(() => () => {
    terrain.dispose()
    village.dispose()
    uniforms.uRock.value.dispose()
  }, [terrain, village, uniforms])
  return (
    <group>
      <mesh geometry={terrain}>
        <shaderMaterial vertexShader={VERT} fragmentShader={FRAG} uniforms={uniforms} />
      </mesh>
      <points geometry={village}>
        <shaderMaterial vertexShader={LAMP_VERT} fragmentShader={LAMP_FRAG}
          transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
    </group>
  )
}
