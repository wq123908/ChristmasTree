import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { moods, useAmbienceStore } from '../store/useAmbienceStore'
import { createRng } from '../textures/canvasKit'
import { panels, useCurtainProgress } from './curtainMotion'
import { galaxyMorph } from './galaxyState'
import { getMaterials } from './materials'
import { architecture } from './Room'

const top = 3.19
const tau = 2 * Math.PI

// 以线性灰度保存麻布的经纬交织和粗纱，远景通过 mipmap 消除细线闪烁。
let yarn: THREE.DataTexture | undefined
function linen() {
  if (yarn) return yarn
  const rng = createRng(251219)
  const n = 256
  const pixels = new Uint8Array(n * n * 4)
  const warp = Float32Array.from({ length: n }, () => rng())
  const weft = Float32Array.from({ length: n }, () => rng())
  for (let y = 0; y < n; ++y) {
    for (let x = 0; x < n; ++x) {
      const under = ((x >> 1) + (y >> 1)) % 2
      const fiber = under ? warp[x] : weft[y]
      const value = 138 + 46 * fiber + 26 * rng() + 39 * (under ? x % 2 : y % 2)
      const k = (y * n + x) * 4
      pixels[k] = pixels[k + 1] = pixels[k + 2] = value
      pixels[k + 3] = 255
    }
  }
  const texture = new THREE.DataTexture(pixels, n, n)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return yarn = texture
}

function pelmets() {
  const m = getMaterials()
  const { box, finish } = architecture()
  for (const { anchor, end } of panels) {
    const side = Math.sign(end - anchor)
    const edge = anchor - side * 0.025
    // 深色嵌轨、香槟色收边。两侧帘盒独立，花园门上方留空。
    box(m.iron, [edge, end, -5.441, -5.387], 3.174, 3.225)
    box(m.ceiling, [edge, end, -5.387, -5.36], 3.16, 3.225)
    box(m.brass, [edge, end, -5.365, -5.356], 3.161, 3.168)
    const stop = anchor + side * (side > 0 ? 0.48 : 0.61)
    box(m.iron, [edge, stop, -5.353, -5.216], 3.173, 3.225)
    box(m.ceiling, [edge, stop, -5.223, -5.203], 3.16, 3.225)
    box(m.brass, [edge, stop, -5.208, -5.2], 3.161, 3.168)
  }
  return finish()
}

/** 靠墙的厚帘。束起的位置让开书桌和窗台，帘头及落地边放松。 */
function drapes() {
  const cloth = new THREE.MeshStandardMaterial({
    color: '#d6c6b5', roughness: 0.94, map: linen(), bumpMap: linen(),
    bumpScale: 0.001, side: THREE.DoubleSide, vertexColors: true,
  })
  const pieces = panels.map(({ anchor, end }) => {
    const side = Math.sign(end - anchor)
    const folds = side > 0 ? 4.5 : 5.5
    const segments = (folds * 2) * 8
    const rows = 40
    const colors: number[] = []
    const tex: number[] = []
    const geo = new ParametricGeometry((u, v, p) => {
      const t = side > 0 ? u : 1 - u
      const gather = Math.exp(-((v - 0.39) ** 2) * 16)
      const width = (side > 0 ? 0.266 : 0.405) - 0.086 * gather + 0.193 * THREE.MathUtils.smoothstep(v, 0.44, 1)
      const angle = folds * tau * t + 0.51 * side + Math.sin(14 * t + 4 * v) * (1 - v) * 0.67
      const wave = Math.sin(angle) + 0.12 * Math.sin(2 * angle + v * 5)
      const ripple = Math.sin(23 * v + 3 * t) * (1 - v) ** 5
      p.set(
        anchor + side * (t * width + 0.008 * Math.sin(7 * v) * t),
        v * top + (1 - v) ** 5 * (0.014 + 0.008 * Math.cos(angle)),
        -5.283 + (0.056 - 0.017 * gather) * wave + 0.006 * ripple,
      )
    }, segments, rows)
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const { position, uv } = geo.attributes
      const t = side > 0 ? uv.getX(i) : 1 - uv.getX(i)
      const relief = THREE.MathUtils.smoothstep(position.getZ(i), -5.34, -5.224)
      const shade = (0.51 + 0.49 * relief) * (1 - 0.45 * uv.getY(i) ** 32)
      const edge = (1 - t) * segments < 1.1
      colors.push(shade, shade * (edge ? 0.76 : 1), shade * (edge ? 0.54 : 1))
      tex.push(t * folds * 0.8, position.getY(i) / 0.305)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2))
    return geo
  })
  const geometry = mergeGeometries(pieces)!
  pieces.forEach((g) => g.dispose())
  return { geometry, cloth }
}

// 两块窗纱共用一次绘制。初始顶点使用完全展开的位置，包围球覆盖整段行程。
function sheers() {
  const pieces = panels.map(({ anchor, end, bundle, pleats }) => {
    const span = Math.abs(end - anchor)
    const side = Math.sign(end - anchor)
    const geo = new THREE.PlaneGeometry(span, top - 0.025, pleats * 10, 22)
    geo.translate((anchor + end) / 2, (top + 0.025) / 2, -5.421)
    const data = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 4), 4)
    for (let i = 0; i < data.count; i++) data.setXYZW(i, anchor, side, bundle, pleats)
    geo.setAttribute('panel', data)
    return geo
  })
  const geo = mergeGeometries(pieces)!
  pieces.forEach((p) => p.dispose())
  return geo
}

const vertex = /* glsl */ `
  attribute vec4 panel;
  uniform float time;
  uniform float drawn;
  varying vec2 weave;
  varying vec3 relief;
  varying vec2 warm;
  void main() {
    float u = panel.y > 0. ? uv.x : 1. - uv.x;
    float drop = 1. - uv.y;
    vec3 p = position;
    float angle = 6.283185 * panel.w * u + panel.y;
    angle += drop * (.61 * sin(9. * u + 3.2 * drop) + .24 * sin(2.7 * drop + time * .58 + 5. * u));
    float wave = sin(angle);
    float breath = sin(time * .55 + panel.x + drop * 4.);
    p.x = mix(panel.x + panel.y * panel.z * u, p.x, drawn);
    p.x += panel.y * drop * u * (.012 * breath + .005 * sin(11. * u));
    p.y += (.008 * wave + .004 * breath) * pow(drop, 5.);
    // 只有约六厘米的净空。避开背后的金属竖框和前面的星星串灯。
    float nearLights = smoothstep(2.55, 2.75, p.y) * (1. - smoothstep(2.91, 3.05, p.y));
    p.z += (.016 - .012 * nearLights) * wave + .002 * sin(2. * angle + uv.y * 6.) + .002 * breath * drop;
    float slope = cos(angle) + .18 * cos(angle * 2. + uv.y * 6.);
    relief = vec3(.5 + .5 * wave, slope, drawn);
    weave = vec2(u * panel.w * .21, uv.y * 3.165);
    // 台灯和右窗串灯透过薄纱的局部暖光
    vec2 lamp = (p.xy - vec2(-3.38, 1.14)) * vec2(2.83, 2.05);
    float lightY = p.y - (2.72 + .077 * (p.x - 2.) * (p.x - 2.));
    warm = vec2(exp(-dot(lamp, lamp)), exp(-lightY * lightY * 26.) * smoothstep(0., .8, p.x));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }
`

const fragment = /* glsl */ `
  uniform sampler2D linenMap;
  uniform float room;
  uniform float lamp;
  uniform float visibility;
  varying vec2 weave;
  varying vec3 relief;
  varying vec2 warm;
  void main() {
    float fiber = texture2D(linenMap, weave / .305).r - .75;
    float border = min(weave.y, 3.165 - weave.y);
    float edge = 1. - smoothstep(.061, .067, border);
    float lace = abs(fract(weave.x * 13.) - .5) + abs(weave.y - .114) * 11.;
    float stitch = 1. - smoothstep(.035, .09, abs(lace - .45));
    float shade = .56 + .28 * relief.x + .16 * relief.y + .6 * fiber;
    float alpha = .42 - .13 * relief.z + .17 * abs(relief.y) + fiber + .2 * edge + .18 * stitch;
    vec3 color = vec3(.22, .30, .51) + room * vec3(.25, .175, .085);
    color += vec3(1., .58, .22) * (warm.x * lamp * .82 + warm.y * .43);
    color *= (1. - .46 * smoothstep(2.96, 3.165, weave.y)) * (1. - .29 * edge);
    gl_FragColor = vec4(color * shade * visibility, clamp(alpha, .12, .93));
  }
`

export function SheerCurtains() {
  const rails = useMemo(pelmets, [])
  const drape = useMemo(drapes, [])
  const voile = useMemo(sheers, [])
  const progress = useCurtainProgress()
  const fabric = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, transparent: true,
    side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false,
    uniforms: {
      linenMap: { value: linen() }, time: { value: 0 }, drawn: { value: 0 },
      room: { value: 1 }, lamp: { value: 1 }, visibility: { value: 1 },
    },
  }), [])
  useFrame(({ clock }, dt) => {
    const { mood, lampDim } = useAmbienceStore.getState()
    const u = fabric.uniforms
    u.time.value = clock.elapsedTime
    u.drawn.value = progress.current
    u.room.value = THREE.MathUtils.damp(u.room.value, moods[mood].light, 4, dt)
    u.lamp.value = THREE.MathUtils.damp(u.lamp.value, lampDim ? 0.35 : 1, 4, dt)
    u.visibility.value = 1 - THREE.MathUtils.smoothstep(galaxyMorph.value, 0.16, 0.68)
  })
  return <>
    {rails.map(({ geometry, material }) => <mesh key={material.uuid} geometry={geometry} material={material} receiveShadow />)}
    <mesh geometry={drape.geometry} material={drape.cloth} receiveShadow />
    <mesh geometry={voile} material={fabric} renderOrder={3} />
  </>
}
