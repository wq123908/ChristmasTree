import * as THREE from 'three'
import { addGrain, makeCanvas, toTexture } from '../../textures/canvasKit'
import { getTextures } from '../assets'
import { Furniture, type Position } from './dayFurniture'

export type FrameSpec = {
  z: number
  y: number
  w: number
  h: number
  frame: 'wood' | 'gold' | 'light'
  tilt: number
}

// 以墙面为画布，局部坐标 x 朝画面右侧（世界 -z），z 朝客厅。
const panelWidth = 3.62
const panelHeight = 3.08
const panelY = 1.645
const lamps = [-1.128, 0, 1.128]
const facing: Position = [Math.PI / 2, 0, 0]

/** 微水泥表层、画灯的光池和相框投下的柔和阴影在布置时一次绘制。 */
function plaster(specs: FrameSpec[]) {
  const scale = 256
  const { canvas, ctx } = makeCanvas(Math.round(panelWidth * scale), Math.round(panelHeight * scale))
  ctx.fillStyle = '#c8b6a5'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(scale, -scale)
  ctx.translate(0, -panelY)
  for (const x of lamps) {
    ctx.save()
    ctx.translate(x, 2.514)
    ctx.scale(0.75, 1.58)
    const light = ctx.createRadialGradient(0, 0, 0, 0, -0.14, 1)
    light.addColorStop(0, '#ffebce')
    light.addColorStop(0.42, '#ffe6c395')
    light.addColorStop(1, '#ffe8cf00')
    ctx.fillStyle = light
    ctx.fillRect(-1, -1.2, 2, 2.2)
    ctx.restore()
  }
  for (const { w, h, z, y, tilt } of specs) {
    ctx.save()
    ctx.translate(-z, y)
    ctx.rotate(tilt)
    ctx.fillStyle = '#8a6d52'
    for (const [blur, drop] of [[15, 11], [4, 3]]) {
      ctx.shadowColor = '#54342680'
      ctx.shadowBlur = blur
      ctx.shadowOffsetY = drop
      ctx.fillRect(-w/2-0.018, -h/2-0.018, w+0.036, h+0.036)
    }
    ctx.restore()
  }
  addGrain(ctx, canvas.width, canvas.height, 10, 2019)
  return new THREE.MeshStandardMaterial({
    map: toTexture(canvas, { colorSpace: THREE.SRGBColorSpace }),
    roughness: 0.94,
    bumpMap: getTextures().wall.bumpMap,
    bumpScale: 0.0014,
  })
}

/** 同一层玻璃共享一次绘制。取视角产生细微的掠射反光，不使用实时反射或折射。 */
function glazing() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 vEye;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec3 vEye;
      void main() {
        vec3 view = normalize(vEye);
        float fresnel = pow(1.0 - clamp(view.x, 0.0, 1.0), 4.0);
        float pane = view.z - 0.44 * view.y;
        float sheen = 1.0 - smoothstep(0.02, 0.17, abs(pane - 0.28));
        gl_FragColor = vec4(0.73, 0.82, 0.97, 0.015 + 0.052 * sheen + 0.23 * fresnel);
      }
    `,
  })
}

export function buildGallery(specs: FrameSpec[]) {
  const f = new Furniture()
  const m = f.m
  const glass = glazing()
  const ivory = new THREE.MeshStandardMaterial({
    color: '#fff7e6', map: getTextures().paper.map, roughness: 0.96,
  })
  // 最边缘木条距移门门套仍有间隔，全高饰面从踢脚线上方开始。
  f.block(m.woodDark, [0.188, panelY, -0.012], [4.12, 3.098, 0.014], 0.002)
  f.block(plaster(specs), [0, panelY, -0.004], [panelWidth, panelHeight, 0.012], 0.005)
  for (let i = 0; i < 10; i++) {
    f.block(m.walnut, [1.841 + i * 0.042, panelY, 0.006], [0.028, 3.082, 0.025], 0.004)
  }
  for (const side of [-1, 1]) {
    f.block(m.bronze, [side * 1.818, panelY, 0.003], [0.007, 3.08, 0.011], 0.0015)
    f.drum(m.bronze, [side * 1.77, 2.62, 0.023], 0.013, 0.044, 0.013, facing)
  }

  for (const x of lamps) {
    f.drum(m.bronze, [x, 2.84, 0.008], 0.039, 0.013, 0.039, facing)
    f.rod(m.bronze, [x, 2.84, 0.01], [x, 2.84, 0.147], 0.006)
    f.rod(m.bronze, [x, 2.84, 0.147], [x, 2.805, 0.147], 0.006)
    f.rod(m.bronze, [x-0.207, 2.8, 0.147], [x+0.207, 2.8, 0.147], 0.016)
    f.block(m.opal, [x, 2.786, 0.141], [0.39, 0.009, 0.014], 0.004, [0.34, 0, 0])
  }

  for (const spec of specs) {
    const { w, h, tilt, y, z } = spec
    const rot: Position = [0, 0, tilt]
    const at = (u: number, v: number, d: number): Position => [
      -z + u * Math.cos(tilt) - v * Math.sin(tilt),
      y + u * Math.sin(tilt) + v * Math.cos(tilt), d,
    ]
    const edge = spec.frame === 'gold' ? m.bronze : spec.frame === 'light' ? m.woodLight : m.walnut
    f.block(m.woodDark, at(0, 0, 0.013), [w+0.033, h+0.033, 0.021], 0.002, rot)
    f.block(ivory, at(0, 0, 0.026), [w+0.024, h+0.024, 0.006], 0.001, rot)
    for (const side of [-1, 1]) {
      f.block(edge, at(0, side*(h/2+0.017), 0.028), [w+0.048, 0.014, 0.039], 0.002, rot)
      f.block(edge, at(side*(w/2+0.017), 0, 0.028), [0.014, h+0.022, 0.039], 0.002, rot)
      f.block(m.bronze, at(0, side*(h/2+0.009), 0.039), [w+0.02, 0.002, 0.005], 0, rot)
      f.block(m.bronze, at(side*(w/2+0.009), 0, 0.039), [0.002, h+0.02, 0.005], 0, rot)
    }
    f.put(glass, new THREE.PlaneGeometry(w+0.017, h+0.017), at(0, 0, 0.037), rot)
  }
  return f.bake()
}
