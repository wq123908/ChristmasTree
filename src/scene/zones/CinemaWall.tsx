import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SPOTS } from '../../data/spots'
import { moods, useAmbienceStore } from '../../store/useAmbienceStore'
import { createRng, fbm, makeCanvas, toTexture, valueNoise } from '../../textures/canvasKit'
import { InteractiveSpot } from '../InteractiveSpot'
import { arrival } from '../arrival'
import { useCurtainProgress } from '../curtainMotion'
import { galaxyMorph } from '../galaxyState'
import { TREE } from '../layout'
import { FOLIAGE, radiusAt, Y_BASE } from '../treeShape'
import { Furniture } from './dayFurniture'
import { cinemaJoinery } from './cinemaFinishes'

const width = 2.816
const height = width * 9 / 16
const center = 0.19
const level = 1.5
const facing = -Math.PI / 2
let film: THREE.CanvasTexture | undefined

/** 圣诞湖畔。仅首次打开时绘制底片，雪花在屏幕的片元着色器中飘动。 */
function winterFilm() {
  if (film) return film
  const w = 2048, h = 1152, shore = 778
  const { canvas, ctx } = makeCanvas(w, h)
  const rand = createRng(20191225)
  const glow = (x: number, y: number, r: number, color: string) => {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r)
    halo.addColorStop(0, color)
    halo.addColorStop(1, 'transparent')
    ctx.fillStyle = halo
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  const sky = ctx.createLinearGradient(0, 0, 0, shore)
  for (const [i, color] of ['#060e23', '#142648', '#32557b', '#786c91', '#d88e8c', '#ffd19d'].entries()) {
    sky.addColorStop(i / 5, color)
  }
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, shore)
  glow(1304, 574, 518, '#ffb88196')

  // 在较小的缓冲区内绘制几层尘埃和暗带，不对整张高清底片逐像素采样。
  const band = (x: number) => 531 - x * 0.321 + 43 * Math.sin(x / 320)
  const nebula = makeCanvas(512, 186)
  const pixels = nebula.ctx.createImageData(512, 186)
  for (let j = 0; j < 186; j++) for (let i = 0; i < 512; i++) {
    const offset = 4 * (i + j * 512)
    const d = (4 * j - band(i * 4)) / 84
    if (Math.abs(d) > 3.2) continue
    const cloud = fbm(i / 30, j / 16, 6, 412)
    const split = d - cloud + 0.4 + 0.16 * Math.sin(i / 7)
    const density = Math.exp(-d * d * 0.57) * (1 - 0.84 * Math.exp(-16 * split * split))
    pixels.data.set([102 + cloud * 137, 121 + cloud * 49, 232 - cloud * 48, density * cloud ** 2 * 255], offset)
  }
  nebula.ctx.putImageData(pixels, 0, 0)
  ctx.globalCompositeOperation = 'lighter'
  ctx.drawImage(nebula.canvas, 0, 0, 2048, 744)
  for (let i = 0; i < 4400; i++) {
    const x = rand() * w
    const y = i < 2300 ? rand() * 557 : band(x) + (rand() + rand() - 1) * 162
    const brightness = Math.pow(rand(), 9)
    const r = 0.27 + brightness * 1.18
    if (brightness > 0.86) glow(x, y, r * 6, '#94ccff40')
    dot(x, y, r, rand() > 0.7 ? '#ffe4babe' : '#bbd7ffad')
  }
  // 七年连成一座很浅的星桥
  for (let i = 0; i < 7; i++) {
    const x = 803 + i * 69, y = 201 + (i - 3) ** 2 * 6
    const r = i === 0 || i === 6 ? 4.6 : 2.4
    glow(x, y, r * 11, '#ffc46a70')
    dot(x, y, r, '#ffeab4')
    ctx.fillStyle = '#ffda92ae'
    ctx.fillRect(x - 0.75, y - 4.7 * r, 1.5, r * 9.4)
    ctx.fillRect(x - 3 * r, y - 0.75, r * 6, 1.5)
  }
  ctx.globalCompositeOperation = 'source-over'
  glow(1424, 302, 216, '#ffe2ae76')
  glow(1424, 302, 83, '#fff3d492')
  dot(1424, 302, 29, '#fff3d1')

  // 用峰线的局部斜率控制雪面的受光。斜向延伸的碎石纹随山势变向。
  const ridge = (x: number, seed: number) => {
    const crest = fbm(x / 128, 1, 7, seed)
    const peak1 = Math.max(0, 1 - Math.abs(x - 567) / 377)
    const peak2 = Math.max(0, 1 - Math.abs(x - 1676) / 312)
    return 523 + 177 * (crest - 0.5) - 206 * peak1 - 132 * peak2
  }
  for (const [seed, shift, offset] of [[63, 163, -1], [14, 0, 58]]) {
    const face = ctx.createLinearGradient(0, 347, 0, 726)
    face.addColorStop(0, shift ? '#8d83a5' : '#263858')
    face.addColorStop(1, shift ? '#c0919e' : '#866d82')
    const peaks = Float32Array.from({ length: w + 32 }, (_, i) => ridge(i - 16 + shift, seed) + offset)
    for (let i = 0; i < w; i += 2) {
      const y = peaks[i + 16]
      const slope = (peaks[i + 26] - peaks[i + 6]) / 20
      const lit = slope * (i < 1340 ? 1 : -1) > 0.07
      const depth = (660 - y) * (0.18 + valueNoise(i / 31, 2, seed) * 0.59)
      ctx.fillStyle = face
      ctx.fillRect(i, y, 2.2, shore - y)
      ctx.fillStyle = lit ? '#ffd1b8be' : '#d4daef50'
      const dx = Math.sign(slope) * depth * (0.23 + 0.14 * rand())
      ctx.beginPath()
      ctx.moveTo(i, y)
      ctx.lineTo(i + 3, peaks[i + 19])
      ctx.lineTo(i + 2 + dx, y + depth * (0.32 + rand() * 0.67))
      ctx.lineTo(i + dx * 0.3, y + depth * 0.27)
      ctx.fill()
    }
  }
  // 远近山林以层层叠压的轮廓向湖畔延伸
  for (const [i, color] of ['#4b516c', '#2c3b57', '#132c46', '#0a192d'].entries()) {
    ctx.fillStyle = color
    for (let x = 0; x < w; x += 2) {
      const rise = Math.abs(x / w - 0.59) ** 1.58 * 496
      const y = 625 + i * 48 - rise + 83 * (fbm(x / 410, i, 6, 71) - 0.57) - rand() * (2 + i * 3)
      ctx.fillRect(x, y, 2, shore - y)
    }
  }
  // 岸边小镇低低的屋檐和暖窗
  for (let i = 0; i < 66; i++) {
    const x = 347 + rand() * 1320
    const y = shore - 10 - (1 + Math.sin(x / 105)) * 14 * rand()
    const size = 4 + rand() * 10
    ctx.fillStyle = '#162337'
    ctx.fillRect(x - size, y - size, size * 2, shore - y + size)
    ctx.fillStyle = '#afadc0'
    ctx.beginPath()
    ctx.moveTo(x - size * 1.3, y - size)
    ctx.lineTo(x, y - size * 2)
    ctx.lineTo(x + size * 1.3, y - size)
    ctx.fill()
    for (const dx of [-0.48, 0.48]) {
      if (rand() < 0.28) continue
      glow(x + size * dx, y, size * 2.1, '#ff832f7c')
      dot(x + size * dx, y, size * 0.178, '#ffdda2')
    }
  }

  // 水面的反射按离岸距离逐渐错位，再压上碎光和细波。
  const ref = makeCanvas(w, shore)
  ref.ctx.drawImage(canvas, 0, 0)
  ctx.fillStyle = '#0f213a'
  ctx.fillRect(0, shore, w, h - shore)
  ctx.globalAlpha = 0.73
  for (let d = 0; d < h - shore; d += 2) {
    const dx = (rand() - 0.5) * (4 + d / 11)
    const dy = Math.max(0, Math.round(shore - 4 - d * 1.64 + rand() * 4))
    ctx.drawImage(ref.canvas, 0, dy, w, 3, dx, shore + d, w, 2)
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < 2200; i++) {
    const d = rand() * (h - shore)
    const x = i % 3 === 0 ? 1424 + (rand() + rand() - 1) * (32 + d * 0.32) : rand() * w
    ctx.fillStyle = i % 3 === 0 ? '#ffe39682' : i % 2 ? '#dae9fb3c' : '#13244268'
    ctx.fillRect(x, d + shore, rand() * (d * 0.065 + 7), 0.5 + rand() * 1.4)
  }

  // 近岸雪松
  for (const side of [0, 1]) {
    for (let i = 0; i < 28; i++) {
      const edge = rand() * 453
      const x = side ? w - edge : edge
      const y = h - 137 + rand() * 209
      const size = (530 - edge) * (0.2 + rand() * 0.93) + 62
      ctx.fillStyle = '#0b1425'
      ctx.fillRect(x - size / 92, y - size, size / 46, size)
      for (let k = 0; k < 74; k++) {
        const t = 0.05 + rand() * 0.79
        const length = size * t * (0.085 + rand() * 0.18) * (k % 2 ? -1 : 1)
        const start = y - size * (1 - t)
        ctx.beginPath()
        ctx.moveTo(x, start)
        ctx.lineTo(x + length, start + Math.abs(length) * 0.61)
        ctx.lineTo(x, start + size * 0.094)
        ctx.fillStyle = '#0a1422'
        ctx.fill()
        if (rand() > 0.68) {
          ctx.strokeStyle = '#7797af71'
          ctx.lineWidth = 0.009 * size
          ctx.stroke()
        }
      }
    }
  }
  const shade = ctx.createLinearGradient(0, 925, 0, h)
  shade.addColorStop(0, '#07132300')
  shade.addColorStop(1, '#020919db')
  ctx.fillStyle = shade
  ctx.fillRect(0, 925, w, h - 925)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#f4dfb6'
  ctx.font = '38px Georgia, serif'
  ctx.fillText('V I I', w / 2, 1035)
  ctx.font = '24px Georgia, serif'
  ctx.fillText('2019.12.25     —     2026.12.25', w / 2, 1080)
  const texture = toTexture(canvas, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 })
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping
  film = texture
  return texture
}

/** 局部坐标 +Z 指向沙发。合并同材质的硬装，柜门和音响分缝在近景中仍有真实深度。 */
function consoleFurniture() {
  const f = new Furniture()
  const { m } = f
  const strip = new THREE.MeshBasicMaterial({ color: 0 })
  cinemaJoinery(f, strip)
  const wash = indirectStrip()
  const flutes = new THREE.PlaneGeometry(2.983, 0.338)
  const floor = new THREE.PlaneGeometry(3.018, 0.888)
  for (const [i, geo] of [flutes, floor].entries()) {
    const uv = geo.attributes.uv
    for (let j = 0; j < uv.count; j++) {
      uv.setY(j, i === 0 ? 1 - 0.5 * uv.getY(j) : 0.5 * uv.getY(j))
    }
  }
  f.put(wash, flutes, [0, 3.029, 0.067])
  f.put(wash, floor, [0, 0.004, 0.454], [-Math.PI / 2, 0, 0])
  const grille = makeCanvas(512, 32)
  grille.ctx.fillStyle = '#15191d'
  grille.ctx.fillRect(0, 0, 512, 32)
  grille.ctx.fillStyle = '#343638'
  for (let y = 0; y < 32; y += 3) {
    for (let x = y % 2; x < 512; x += 3) grille.ctx.fillRect(x, y, 1.6, 1.6)
  }
  const fabric = new THREE.MeshStandardMaterial({
    map: toTexture(grille.canvas, { colorSpace: THREE.SRGBColorSpace, repeat: [2, 2] }),
    roughness: 0.64,
  })

  // 挂架、铝框、深色封边和底部红外接收窗。
  f.block(m.iron, [0, level, 0.111], [1.21, 0.808, 0.039], 0.012)
  f.block(m.steel, [0, level, 0.143], [width + 0.033, height + 0.033, 0.031], 0.012)
  f.block(m.obsidian, [0, level, 0.157], [width + 0.026, height + 0.026, 0.008], 0.004)
  f.block(m.obsidian, [0, 0.691, 0.151], [0.124, 0.014, 0.019], 0.004)

  for (const x of [-0.524, 0.524]) f.block(m.iron, [x, 0.507, 0.346], [0.119, 0.014, 0.075], 0.005)
  f.block(fabric, [0, 0.558, 0.343], [1.392, 0.091, 0.118], 0.039)
  f.block(m.obsidian, [0, 0.603, 0.343], [0.217, 0.003, 0.076], 0.001)
  for (const x of [-0.06, 0, 0.06]) f.drum(m.steel, [x, 0.605, 0.343], 0.008, 0.002)
  for (const x of [-0.688, 0.688]) f.block(m.bronze, [x, 0.557, 0.343], [0.008, 0.069, 0.092], 0.004)

  // 两册压着烫金书脊的相册和一只矮口陶瓶，均低于屏幕下沿。
  for (const [i, cover] of [m.sage, m.enamel].entries()) {
    const y = 0.522 + i * 0.045, x = -1.128 + i * 0.031
    f.block(cover, [x, y, 0.297], [0.34, 0.041, 0.246], 0.005)
    f.block(m.paper, [x + 0.005, y, 0.296], [0.327, 0.031, 0.223], 0.003)
    for (const shift of [-0.132, 0.132]) f.block(m.bronze, [x + shift, y, 0.42], [0.006, 0.039, 0.002])
  }
  f.lathe(m.porcelain, [1.14, 0.5, 0.276], [
    [0, 0], [0.055, 0], [0.079, 0.009], [0.094, 0.048], [0.093, 0.089], [0.079, 0.106],
    [0.039, 0.131], [0.024, 0.15], [0.024, 0.174], [0.021, 0.174], [0.021, 0.127],
  ])
  f.rim(m.bronze, [1.14, 0.674, 0.276], 0.023, 0.0019)
  for (const x of [1.14, -1.106, 0]) f.wash(m.shade, [x, 0.501, 0.286], x ? 0.444 : 1.768, 0.334)
  return { pieces: f.bake(), strip, wash }
}

/** 两条灯带是一张图的上下半幅。格栅由下而上受光，地面光晕向前后两侧衰减。 */
function indirectStrip() {
  const w = 256, h = 160
  const { ctx, canvas } = makeCanvas(w, h)
  const img = ctx.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    const strength = y < h / 2 ? Math.exp(-8 * v) * (1 - THREE.MathUtils.smoothstep(v, 0.39, 0.5))
      : Math.exp(-((v - 0.625) ** 2) * 66) * THREE.MathUtils.smoothstep(v, 0.5, 0.59) * 0.57
    for (let x = 0; x < w; x++) {
      const ends = THREE.MathUtils.smoothstep(Math.min(x, w - 1 - x), 0, 17)
      img.data.set([255, 211, 153, 255 * ends * strength], (y * w + x) * 4)
    }
  }
  ctx.putImageData(img, 0, 0)
  const map = toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
}

/** 屏幕背光映在大理石上的柔和光晕。 */
function backlight() {
  const { ctx, canvas } = makeCanvas(384, 272)
  const pixels = ctx.createImageData(384, 272)
  for (let y = 0; y < 272; y++) for (let x = 0; x < 384; x++) {
    const dx = Math.max(0, Math.abs(x - 192) - 174)
    const dy = Math.max(0, Math.abs(y - 136) - 98)
    const tint = 0.5 + 0.5 * Math.cos(x / 65)
    const edge = 1 - THREE.MathUtils.smoothstep(Math.max(dx / 18, dy / 38), 0.6, 1)
    const light = Math.exp(-dx * dx / 98 - dy * dy / 264) * edge
    pixels.data.set([255 - tint * 100, 175 + tint * 12, 123 + tint * 132, 255 * light], 4 * (y * 384 + x))
  }
  ctx.putImageData(pixels, 0, 0)
  return toTexture(canvas, { colorSpace: THREE.SRGBColorSpace })
}

const screenVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vEye;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.);
    vEye = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

/** 按树上的同一条螺旋灯线绘制朝向电视的灯珠。只烘焙散焦光斑，视差在屏幕上计算。 */
function reflectedLights() {
  const { canvas, ctx } = makeCanvas(256, 320)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 256, 320)
  ctx.globalCompositeOperation = 'lighter'
  function bulb(x: number, y: number, radius: number, color: string) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
    glow.addColorStop(0, color)
    glow.addColorStop(0.24, color + '88')
    glow.addColorStop(1, color + '00')
    ctx.fillStyle = glow
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  }
  for (let i = 0; i < 240; i++) {
    const f = i / 239, angle = f * 18 * Math.PI
    if (Math.cos(angle) < 0) continue
    const x = 128 + Math.sin(angle) * (radiusAt(f) + 0.03) * 100
    const y = 320 - (Y_BASE + 0.06 + f * (FOLIAGE - 0.18)) * 100
    bulb(x, y, 4.5 + 1.7 * Math.sin(29 * i), i % 9 === 0 ? '#accaff' : '#ffca85')
  }
  bulb(128, 320 - (Y_BASE + FOLIAGE + 0.16) * 100, 11, '#ffe4b6')
  const map = toTexture(canvas, { anisotropy: 1 })
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
  return map
}

const screenFrag = /* glsl */ `
  uniform sampler2D still;
  uniform sampler2D bulbs;
  uniform float time;
  uniform float power;
  uniform float tree;
  uniform float curtains;
  varying vec2 vUv;
  varying vec3 vEye;
  vec2 seed(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.xx + a.yz) * a.zy);
  }
  float snow(vec2 p, float scale, float speed, float radius) {
    p += vec2(.003, .024) * time * speed;
    p *= scale;
    vec2 r = seed(floor(p));
    vec2 center = .21 + r * .58;
    center.x += .125 * sin(time * .7 + r.y * 43.);
    vec2 delta = fract(p) - center;
    return (1. - smoothstep(.0, radius, length(delta))) * (.13 + .87 * r.x);
  }
  void main() {
    vec2 p = vUv * vec2(1.77778, 1.);
    vec3 eye = normalize(vEye);
    float grazing = pow(max(0., 1. - abs(eye.x)), 3.);
    // 反射线分别落在树心所在的平面与落地窗上，不增加场景渲染次数。
    vec3 origin = cameraPosition - vEye;
    vec2 hit = origin.zy + vEye.zy * ((origin.x - ${TREE.x.toFixed(3)}) / min(-.01, vEye.x));
    vec2 uvTree = vec2(.5, 0.) + (hit - vec2(${TREE.z.toFixed(3)}, 0.)) / vec2(2.56, 3.2);
    float fraction = (hit.y - ${(Y_BASE + 0.06).toFixed(3)}) / ${(FOLIAGE - 0.18).toFixed(3)};
    float lit = smoothstep(0., .12, 1.12 * tree - clamp(fraction, 0., 1.));
    vec3 reflection = texture2D(bulbs, uvTree).rgb * lit * .103;
    vec2 pane = origin.xy + vec2(eye.x, -eye.y) * (origin.z + 5.5) / max(.02, eye.z);
    float windowMask = (1. - smoothstep(3.87, 4.07, abs(pane.x))) *
                       (1. - smoothstep(1.39, 1.55, abs(pane.y - 1.55))) * step(.02, eye.z);
    vec4 posts = abs(vec4(pane.x) - vec4(-2.75, -1.5, .35, 2.15));
    float frame = smoothstep(.0, .11, min(min(posts.x, posts.y), min(posts.z, posts.w)));
    reflection += vec3(.019, .027, .046) * windowMask * mix(.22, 1., frame) * curtains;
    vec3 color = vec3(.005, .008, .012) + reflection * (1. - .75 * power + grazing);
    vec3 film = texture2D(still, vUv).rgb;
    float flakes = snow(p, 18., .72, .035) * .28 + snow(p, 8., 1.47, .043) * .44;
    color += (film * 1.48 + vec3(.81, .92, 1.) * flakes) * power;
    gl_FragColor = vec4(color, 1.);
  }
`

export function CinemaWall() {
  const curtain = useCurtainProgress()
  const { pieces, strip, wash } = useMemo(consoleFurniture, [])
  const halo = useMemo(backlight, [])
  const tvOn = useAmbienceStore((s) => s.tvOn)
  const screen = useRef<THREE.ShaderMaterial>(null)
  const bias = useRef<THREE.MeshBasicMaterial>(null)
  const uniforms = useMemo(() => ({
    still: { value: winterFilm() },
    bulbs: { value: reflectedLights() },
    time: { value: 0 },
    power: { value: 0 },
    tree: { value: 0 },
    curtains: { value: 1 },
  }), [])
  useFrame(({ clock }, delta) => {
    if (!screen.current || !bias.current) return
    const u = screen.current.uniforms
    u.time.value = clock.elapsedTime
    const home = arrival.lounge * (1 - THREE.MathUtils.smoothstep(galaxyMorph.value, 0, 0.45))
    const target = tvOn ? home : 0
    const state = useAmbienceStore.getState()
    const mood = moods[state.mood]
    u.tree.value = arrival.tree * home
    u.curtains.value = 1 - 0.72 * curtain.current
    strip.color.r = THREE.MathUtils.damp(strip.color.r, 2.3 * mood.light * home, 5, delta)
    strip.color.g = 0.65 * strip.color.r
    strip.color.b = 0.29 * strip.color.r
    wash.opacity = strip.color.r * 0.089
    u.power.value = THREE.MathUtils.damp(u.power.value, target, 8, delta)
    bias.current.opacity = u.power.value * 0.79
  })
  return (
    <>
      <group position={[4, 0, center]} rotation-y={facing}>
        {pieces.map(({ geometry, material }) => (
          <mesh key={material.uuid} geometry={geometry} material={material} receiveShadow={!material.transparent} />
        ))}
        <mesh position={[0, level, 0.096]}>
          <planeGeometry args={[3.03, 2.15]} />
          <meshBasicMaterial ref={bias} map={halo} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        <mesh position={[-0.034, 0.691, 0.161]}>
          <sphereGeometry args={[0.003, 8, 6]} />
          <meshBasicMaterial color={tvOn ? '#ffefd8' : '#dd4327'} />
        </mesh>
      </group>
      <InteractiveSpot spot={SPOTS.tv} firefly={false} onTrigger={() => useAmbienceStore.getState().toggleTV()}>
        <mesh position={[3.838, level, center]} rotation-y={facing}>
          <planeGeometry args={[width, height]} />
          <shaderMaterial ref={screen} uniforms={uniforms} vertexShader={screenVert} fragmentShader={screenFrag} />
        </mesh>
      </InteractiveSpot>
    </>
  )
}
