import * as THREE from 'three'
import { Furniture, type Position } from './dayFurniture'

const cups = [[2.78, -0.33], [3.03, -0.07]]
const table = 0.46
const foot = table + 0.005
const surface = foot + 0.084
const cream = '#fff1d8'

// 剖面按毫米标注。色釉、露胎和烘烤的深浅直接随剖面过渡，同一饰面的器物一起绘制。
function turn(profile: [number, number, string][], segments = 48) {
  const path = profile.map(([r, y]) => new THREE.Vector2(r / 1000, y / 1000))
  const geo = new THREE.LatheGeometry(path, segments)
  const palette = profile.map(([, , ink]) => new THREE.Color(ink))
  const color = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
  for (let i = 0; i < color.count; i++) {
    const c = palette[i % path.length]
    color.setXYZ(i, c.r, c.g, c.b)
  }
  return geo.setAttribute('color', color)
}

export function cocoaSet() {
  const f = new Furniture()
  const { m, rng } = f
  const glaze = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24 })
  const baked = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
  for (const [i, [x, z]] of cups.entries()) {
    const side = i === 0 ? -1 : 1
    const ink = i === 0 ? '#32605a' : '#a24040'
    // 嵌进茶几原有的铜圈，杯底在木垫上形成很浅的压痕。
    f.lathe(m.walnut, [x, table, z], [
      [0, 0], [0.057, 0], [0.057, 0.0045], [0.055, 0.006], [0.042, 0.006], [0.038, 0.005], [0, 0.005],
    ])
    f.put(glaze, turn([
      [0, 2, cream], [24, 2, cream], [26, 0, '#b38458'], [31, 0, '#c79568'], [32, 3, ink],
      [36, 5, ink], [40, 11, ink], [42, 22, ink], [43, 70, ink], [44.5, 88, ink],
      [44.5, 91, ink], [43.5, 92, cream], [41.5, 92, cream], [40.4, 90, cream],
      [40, 84, '#dcb18c'], [39, 63, '#8e5a33'], [0, 63, '#8e5a33'],
    ]), [x, foot, z])
    const ear = new THREE.CatmullRomCurve3([
      [38, 69], [56, 75], [70, 68], [71, 52], [63, 39], [40, 27],
    ].map(([a, b]) => new THREE.Vector3(side * a / 1000, b / 1000, 0)))
    const handle = new THREE.TubeGeometry(ear, 22, 0.0064, 9)
    const tint = new THREE.Color(ink)
    const color = new THREE.BufferAttribute(new Float32Array(handle.attributes.position.count * 3), 3)
    for (let j = 0; j < color.count; j++) color.setXYZ(j, tint.r, tint.g, tint.b)
    f.put(glaze, handle.setAttribute('color', color), [x, foot, z])
    f.rim(m.bronze, [x, foot + 0.0919, z], 0.0434, 0.0008)
    // 每只杯上七颗星，和茶几小书的封面呼应。
    for (let j = -3; j <= 3; j++) {
      const angle = 0.12 + j * 0.315
      const y = foot + 0.048 + 0.006 * Math.cos(j * 1.52)
      const p: Position = [x + 0.0425 * Math.sin(angle), y, z + 0.0425 * Math.cos(angle)]
      const r = j === 0 ? 0.0085 : Math.abs(j) % 2 ? 0.002 : 0.0033
      f.oval(m.bronze, p, [0.0014, r, 0.001], [0, angle, 0])
      f.oval(m.bronze, p, [r * 0.8, 0.0012, 0.001], [0, angle, 0])
    }
    // 可可沿杯口爬升，边缘留一圈浅色奶沫。
    f.put(glaze, turn([
      [40.2, 1.9, '#562b17'], [39.7, 1, '#b67544'], [38, 0.5, '#e2ad7a'],
      [36, 0.1, '#96522e'], [33, 0, '#6b351d'], [0, 0, '#804424'],
    ]), [x, surface, z])
    for (const [dx, dz, tilt] of [[-14, 5, 0.28], [7, -14, -0.35], [12, 9, 0.08]]) {
      f.put(baked, turn([
        [8, -3, '#8f5530'], [9.6, 1, '#dab088'], [9.6, 8, cream],
        [8.8, 10, cream], [7, 10.7, '#ffe2bb'], [0, 11, '#f3bf81'],
      ], 14), [x + side * dx / 1000, surface, z + dz / 1000], [tilt, 0, side * 0.13])
    }
  }

  // 浅碟和三块曲奇各自落在盘底；每块饼边略有不同，巧克力豆半埋进面团。
  const plate: Position = [2.95, table, -0.36]
  f.wash(m.shade, [plate[0], table + 0.0012, plate[2]], 0.256, 0.256)
  f.put(glaze, turn([
    [0, 0, cream], [52, 0, cream], [58, 4, cream], [88, 14, cream], [90, 16, cream],
    [89, 18, cream], [86, 18, cream], [70, 9, cream], [61, 7, '#e9d4b1'], [0, 7, '#dfc8a4'],
  ]), plate)
  f.rim(m.bronze, [plate[0], table + 0.018, plate[2]], 0.087, 0.0008)
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3 + 0.27
    const x = plate[0] + Math.cos(a) * 0.033, z = plate[2] + Math.sin(a) * 0.033
    const cookie = turn([
      [0, 0, '#90532b'], [24, 0, '#88512a'], [26, 3, '#ad6029'], [25, 7, '#c88239'],
      [22, 9, '#da9855'], [15, 10, '#ecb565'], [0, 11, '#f0bc7a'],
    ], 32)
    const pos = cookie.attributes.position
    for (let n = 0; n < pos.count; n++) {
      const theta = Math.atan2(pos.getX(n), pos.getZ(n))
      const k = 1 + 0.035 * Math.sin(theta * 11 + i) + 0.024 * Math.cos(theta * 7)
      pos.setXYZ(n, pos.getX(n) * k, pos.getY(n), pos.getZ(n) * k)
    }
    f.put(baked, cookie, [x, table + 0.007, z])
    for (let j = 0; j < 8; j++) {
      const radius = Math.sqrt(j) * 0.007
      const angle = a + j * 2.4
      const chip = turn([[3, -2, '#431f10'], [3, 0.4, '#522a17'], [1, 2, '#713920'], [0, 2.4, '#492311']], 6)
      f.put(glaze, chip, [x + Math.sin(angle) * radius, table + 0.0176 - j * 0.0001, z + Math.cos(angle) * radius],
        [rng() - 0.5, angle, 0])
    }
  }
  return f.bake()
}

/** 两条蒸汽共用一个面片批次，沿世界竖直方向展开，宽度朝向相机。 */
export function cocoaSteam() {
  const geo = new THREE.BufferGeometry()
  const anchors = cups.flatMap(([x, z]) => Array(4).fill([x, surface, z]).flat())
  geo.setAttribute('position', new THREE.Float32BufferAttribute(anchors, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(cups.flatMap(() => [0, 0, 1, 0, 1, 1, 0, 1]), 2))
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
  geo.computeBoundingSphere()
  geo.boundingSphere!.radius += 0.38
  const uniforms = { time: { value: 0 }, heat: { value: 0 }, fade: { value: 1 } }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      uniform float heat;
      varying vec2 vUv;
      varying float phase;
      void main() {
        vUv = uv;
        phase = position.x * 18.;
        vec4 p = modelViewMatrix * vec4(position + vec3(0., uv.y * (.235 + heat * .115), 0.), 1.);
        p.x += (uv.x - .5) * .196;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      uniform float time, heat, fade;
      varying vec2 vUv;
      varying float phase;
      void main() {
        float y = vUv.y;
        float x = vUv.x - .5;
        float t = time * 1.65 + phase;
        float curl = .08 * sin(y * 10. - t) + .04 * cos(y * 19. - t * 1.53);
        float w = .044 + y * .096;
        vec2 d = (x + vec2(.06, -.06) + curl * vec2(.72, -1.)) / w;
        vec2 vapor = exp(-d * d) * (.75 + .25 * sin(vec2(13., 17.) * y - t * 2.));
        float alpha = smoothstep(0., .11, y) * (1. - smoothstep(.09, .99, y));
        gl_FragColor = vec4(1., .87, .72, (vapor.x + vapor.y) * alpha * fade * (.095 + .1 * heat));
      }
    `,
  })
  return { geo, material, uniforms }
}
