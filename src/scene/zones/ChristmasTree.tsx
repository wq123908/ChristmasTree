import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { memories, treeMemories } from '../../data/memories'
import { SPOTS } from '../../data/spots'
import { useInteractionStore } from '../../store/useInteractionStore'
import { useSceneStore } from '../../store/useSceneStore'
import { pickCoupon } from '../../systems/surprises'
import { createRng } from '../../textures/canvasKit'
import { getMemoryTexture } from '../../textures/memoryTextures'
import { getGlowTexture, getStarburstTexture } from '../assets'
import { galaxyMorph } from '../galaxyState'
import { InteractiveSpot } from '../InteractiveSpot'
import { TREE } from '../layout'
import { boughGeometry, firSpray, ribbonGeometry } from '../fir'
import { arrival, bulbPower } from '../arrival'
import { treeSkirt } from '../treeSkirt'
import { getMaterials } from '../materials'
import { FOLIAGE, radiusAt, Y_BASE } from '../treeShape'

type GiftSpec = {
  pos: [number, number, number]
  size: [number, number, number]
  rot: number
  box: THREE.Material
  ribbon: THREE.Material
}

const branchCount = (level: number) => Math.round(22 - (level/15)*15)
function createStarGeometry() {
  const shape = new THREE.Shape()
  const outer = 0.13
  const inner = 0.058
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.028, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 })
  geo.center()
  return geo
}

/** 有搭边的盒盖、缎带的回折及压在中间的结。每盒只绘制两种实体材质。 */
function wrappedGift([w, h, d]: GiftSpec['size']) {
  const lid = h * 0.2
  const band = w * 0.095
  const paper = mergeGeometries([
    new RoundedBoxGeometry(w, h - lid, d, 1, 0.004).translate(0, (h - lid) / 2, 0),
    new RoundedBoxGeometry(w + 0.008, lid, d + 0.008, 1, 0.004).translate(0, h - lid / 2, 0),
  ])
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(0.21, 0.25, 0.37, -0.038, 0, -0.012)
  shape.bezierCurveTo(0.34, -0.027, 0.21, 0.218, 0, 0)
  const loop = new THREE.ExtrudeGeometry(shape, { depth: 0.095, bevelEnabled: false, curveSegments: 14 })
    .translate(0, 0, -0.0475).scale(w, w, w)
  const ribbon = mergeGeometries([
    new RoundedBoxGeometry(w+0.011, h+0.003, band, 1, 0.005).translate(0, h/2, 0),
    new RoundedBoxGeometry(band, h+0.005, d+0.011, 1, 0.005).translate(0, h/2, 0),
    loop.clone().rotateY(0.37).translate(0, h+0.009, 0),
    loop.rotateY(Math.PI+0.28).translate(0, h+0.01, 0),
    new RoundedBoxGeometry(band, band * 0.72, band * 1.2, 2, 0.008).rotateY(0.34).translate(0, h+0.014, 0),
  ])
  return { paper, ribbon }
}

function GiftBox({ gift, onSelect }: { gift: GiftSpec; onSelect: () => void }) {
  const group = useRef<THREE.Group>(null)
  const { paper, ribbon } = useMemo(() => wrappedGift(gift.size), [gift.size])
  const shake = useRef(-1)
  useFrame((_, delta) => {
    if (!group.current || shake.current < 0) return
    const t = (shake.current += delta)
    if (t > 0.45) {
      group.current.rotation.z = 0
      group.current.position.y = gift.pos[1]
      shake.current = -1
      return
    }
    const k = 1 - t / 0.45
    group.current.rotation.z = Math.sin(t * 26) * 0.16 * k
    group.current.position.y = gift.pos[1] + Math.abs(Math.sin(t * 13)) * 0.05 * k
  })
  return (
    <group ref={group} position={gift.pos} rotation={[0, gift.rot, 0]} userData={{ onSelect: () => {
      shake.current = 0
      onSelect()
    } }}>
      <mesh position={[0, gift.size[1] / 2 + 0.025, 0]}>
        <boxGeometry args={[gift.size[0] + 0.06, gift.size[1] + 0.05, gift.size[2] + 0.06]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh geometry={paper} position-y={0.024} material={gift.box} castShadow receiveShadow />
      <mesh geometry={ribbon} position-y={0.024} material={gift.ribbon} receiveShadow />
    </group>
  )
}

/** 金粉闪点：细小的香槟金光点，随时间明灭 */
const GLITTER_VERT = /* glsl */ `
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float twinkle = 0.5 + 0.5 * sin(uTime * (1.4 + aPhase * 0.7) + aPhase * 6.0);
    vAlpha = pow(twinkle, 3.0) * uOpacity;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uPixelRatio * (2.0 + 2.6 * vAlpha) * (3.2 / max(-mv.z, 0.8));
    gl_Position = projectionMatrix * mv;
  }
`

const GLITTER_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * 1.8, a * vAlpha);
  }
`

const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

const LIGHT_INTENSITY = [0.8, 1.1, 0.95, 0.55]

/** 四盏灯跟房间同时停止绘制，避免树淡出时临时重新编译全屋材质。 */
export function TreeLights() {
  const lights = useRef<(THREE.PointLight | null)[]>([])
  useFrame(() => {
    const opacity = 1 - smooth(0.12, 0.7, galaxyMorph.value)
    lights.current.forEach((light, i) => {
      if (!light) return
      const power = i === 3 ? arrival.star : bulbPower(0.12 + i * 0.315)
      light.intensity = LIGHT_INTENSITY[i] * opacity * power
    })
  })
  return <group position={[TREE.x, 0, TREE.z]}>
    {[0.85, 1.55, 2.25, Y_BASE + FOLIAGE + 0.16].map((y, i) =>
      <pointLight key={y} ref={(node) => { lights.current[i] = node }}
        position={[0, y, 0]} color={['#ffb060', '#ffb060', '#ffbe78', '#e8c98a'][i]}
        intensity={0} distance={[3.2, 3.6, 4.2, 4.5][i]} decay={2} />
    )}
  </group>
}

/** 客厅中央的圣诞树（星河之核）：蓬松松枝、闪烁串灯、彩球、拍立得、礼盒与树顶星 */
export function ChristmasTree() {
  const m = getMaterials()
  const glow = getGlowTexture()
  const starburst = getStarburstTexture()
  const openModal = useInteractionStore((s) => s.openModal)
  const setSpotHidden = useInteractionStore((s) => s.setSpotHidden)
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const toggleGalaxy = useSceneStore((s) => s.toggleGalaxy)
  const root = useRef<THREE.Group>(null)
  const boughs = useRef<THREE.InstancedMesh>(null)
  const bulbs = useRef<THREE.InstancedMesh>(null)
  const ornaments = useRef<THREE.InstancedMesh>(null)
  const crowns = useRef<THREE.InstancedMesh>(null)
  const snowCap = useRef<THREE.InstancedMesh>(null)
  const glitterMaterial = useRef<THREE.ShaderMaterial>(null)
  const giftTimer = useRef<number | null>(null)
  useEffect(() => () => {
    if (giftTimer.current !== null) window.clearTimeout(giftTimer.current)
  }, [])

  const boughGeo = useMemo(boughGeometry, [])
  const garland = useMemo(() => ribbonGeometry(radiusAt,Y_BASE,FOLIAGE),[])
  const starGeo = useMemo(createStarGeometry, [])

  // 树自己的材质（不与房间共享），星河展开时整体渐隐
  const mats = useMemo(() => {
    const clone = (source: THREE.MeshStandardMaterial) => {
      const mat = source.clone()
      mat.transparent = true
      return mat
    }
    const pine = new THREE.MeshStandardMaterial({
      map: firSpray(), side: THREE.DoubleSide, transparent: true, alphaTest: 0.32,
      roughness: 0.87, emissiveMap: firSpray(), emissive: '#a6c395', emissiveIntensity: 0.13,
    })
    pine.forceSinglePass = true
    const ribbon = new THREE.MeshStandardMaterial({
      color: '#c39661', side: THREE.DoubleSide, metalness: 0.56, roughness: 0.41, transparent: true,
      envMapIntensity: 0.95,
    })
    ribbon.forceSinglePass = true
    const wire = new THREE.MeshStandardMaterial({ color: '#534836', transparent: true, roughness: 0.48, metalness: 0.35 })
    const pineDark = clone(m.pine)
    pineDark.color = new THREE.Color('#5d7a66')
    const knitCream = clone(m.knitCream)
    knitCream.vertexColors = true
    const woodDark = clone(m.woodDark)
    const gold = clone(m.gold)
    const ornament = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
      transparent: true,
    })
    const bulb = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true })
    const card = new THREE.MeshStandardMaterial({ color: '#fbf7ef', roughness: 0.8, transparent: true })
    const string = new THREE.MeshBasicMaterial({ color: '#d8c9a8', transparent: true })
    const snow = new THREE.MeshStandardMaterial({ color: '#dfe8fb', roughness: 0.95, emissive: '#2a3660', emissiveIntensity: 0.25, transparent: true })
    const star = new THREE.MeshStandardMaterial({ color: '#f6e6c8', emissive: '#e8c98a', emissiveIntensity: 0.95, roughness: 0.25, metalness: 0.7, transparent: true })
    const velvet = {
      red: new THREE.MeshStandardMaterial({ color: '#5a1519', roughness: 0.96, transparent: true }),
      green: new THREE.MeshStandardMaterial({ color: '#17382b', roughness: 0.96, transparent: true }),
      gold: new THREE.MeshStandardMaterial({ color: '#a88a5c', roughness: 0.82, transparent: true }),
      cream: new THREE.MeshStandardMaterial({ color: '#cfc2aa', roughness: 0.92, transparent: true }),
    }
    const polaroids = treeMemories.map((memory) => new THREE.MeshStandardMaterial({ map: getMemoryTexture(memory, 1), roughness: 0.7, transparent: true }))
    return { pine, ribbon, wire, pineDark, knitCream, woodDark, gold, ornament, bulb, card, string, snow, star, velvet, polaroids }
  }, [m])
  const fadeMaterials = useMemo(
    () => [
      mats.pine,
      mats.ribbon,
      mats.wire,
      mats.pineDark,
      mats.knitCream,
      mats.woodDark,
      mats.gold,
      mats.ornament,
      mats.bulb,
      mats.card,
      mats.string,
      mats.snow,
      mats.star,
      ...Object.values(mats.velvet),
      ...mats.polaroids,
    ],
    [mats],
  )
  const glitterUniforms = useMemo(() => ({ uTime: { value: 0 }, uPixelRatio: { value: 1 }, uOpacity: { value: 1 } }), [])
  const starburstMaterial = useMemo(
    () => new THREE.SpriteMaterial({ map: starburst, color: '#f3e2c4', opacity: 0.95, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [starburst],
  )
  const starGlowMaterial = useMemo(
    () => new THREE.SpriteMaterial({ map: glow, color: '#e8d5b7', opacity: 0.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [glow],
  )
  const glintMaterial = useMemo(
    () => new THREE.SpriteMaterial({ map: glow, color: '#f5d9a6', opacity: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [glow],
  )

  // 星河态下圣诞树已消散，隐藏它的交互提示
  useEffect(() => {
    for (const id of [SPOTS.treeStar.id, SPOTS.treePolaroid.id, SPOTS.giftBox.id]) setSpotHidden(id, isGalaxyMode)
  }, [isGalaxyMode, setSpotHidden])

  // 松枝实例
  const boughCount = useMemo(() => {
    let total = 0
    for (let t = 0; t < 16; t++) total += branchCount(t)
    return total * 3
  }, [])

  useLayoutEffect(() => {
    const mesh = boughs.current
    if (!mesh) return
    const rng = createRng(31)
    const dummy = new THREE.Object3D()
    const qYaw = new THREE.Quaternion()
    const qTilt = new THREE.Quaternion()
    const yAxis = new THREE.Vector3(0, 1, 0)
    const zAxis = new THREE.Vector3(0, 0, 1)
    const color = new THREE.Color()
    let index = 0

    const place = (angle: number, droop: number, length: number, width: number, origin: THREE.Vector3) => {
      qYaw.setFromAxisAngle(yAxis, -angle)
      qTilt.setFromAxisAngle(zAxis, -droop)
      dummy.position.copy(origin)
      dummy.quaternion.copy(qYaw).multiply(qTilt)
      dummy.scale.set(length, width, width)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      const l = 0.68 + rng() * 0.54
      color.setRGB(l * 0.96, l, l * 0.94)
      mesh.setColorAt(index, color)
      index++
    }

    for (let t = 0; t < 16; t++) {
      const f = t / 15
      const count = branchCount(t)
      const y = Y_BASE + f * FOLIAGE
      const r = radiusAt(f)
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + t * 0.9 + (rng() - 0.5) * 0.24
        const droop = 0.145 - f * 0.36 + (rng() - 0.5) * 0.19
        const length = r * (0.92 + rng() * 0.14)
        const width = (1 - f * 0.74)*(0.84+rng()*0.24)
        const origin = new THREE.Vector3(Math.cos(angle) * 0.03, y+(rng()-0.5)*0.076, Math.sin(angle) * 0.03)
        place(angle, droop, length, width, origin)
        // 每根主枝再分出两根小枝，让树冠更蓬松
        const mid = new THREE.Vector3(
          origin.x + Math.cos(angle) * length * 0.45,
          origin.y - Math.sin(droop) * length * 0.45,
          origin.z + Math.sin(angle) * length * 0.45,
        )
        place(angle + 0.55, droop - 0.08, length * 0.58, width * 0.7, mid)
        place(angle - 0.55, droop - 0.08, length * 0.58, width * 0.7, mid)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [boughCount])

  // 串灯与彩球实例
  const bulbData = useMemo(() => {
    const rng = createRng(57)
    const count = 240
    const list = Array.from({ length: count }, (_, i) => {
      const f = i / (count - 1)
      const y = Y_BASE + 0.06 + f * (FOLIAGE - 0.18)
      const r = radiusAt(f) + 0.03
      const a = f * 9 * Math.PI * 2
      const roll = rng()
      const base =
        roll < 0.72
          ? [1.0, 0.82, 0.55]
          : roll < 0.84
            ? [1.0, 0.3, 0.22]
            : roll < 0.94
              ? [1.0, 0.74, 0.3]
              : [0.55, 0.75, 1.0]
      return {
        position: [Math.cos(a) * r, y, Math.sin(a) * r] as [number, number, number],
        base,
        speed: 0.8 + rng() * 2.2,
        phase: rng() * Math.PI * 2,
      }
    })
    return list
  }, [])

  const cable = useMemo(() => {
    const points=bulbData.map(({position})=>new THREE.Vector3(...position))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 560, 0.0024, 4, false)
  },[bulbData])

  const ornamentData = useMemo(() => {
    const rng = createRng(91)
    const palette = ['#c8202a', '#e9b54b', '#f4e4c4', '#d7dce3', '#b3202a', '#f0cf7d']
    return Array.from({ length: 54 }, () => {
      const f = 0.03 + rng() * 0.87
      const r = radiusAt(f) + 0.023
      const a = rng() * Math.PI * 2
      return {
        position: [Math.cos(a) * r, Y_BASE + f * FOLIAGE - 0.03, Math.sin(a) * r] as [number, number, number],
        size: 0.045 + rng() * 0.022,
        color: palette[Math.floor(rng() * palette.length)],
      }
    })
  }, [])

  // 枝梢的微微积雪与金粉闪点
  const snowCapData = useMemo(() => {
    const rng = createRng(404)
    return Array.from({ length: 170 }, () => {
      const f = 0.04 + rng() * 0.9
      const r = radiusAt(f) * (0.82 + rng() * 0.2)
      const a = rng() * Math.PI * 2
      return {
        position: [Math.cos(a) * r, Y_BASE + f * FOLIAGE - 0.03 + rng() * 0.04, Math.sin(a) * r] as [number, number, number],
        size: 0.008 + rng() * 0.009,
      }
    })
  }, [])

  const glitter = useMemo(() => {
    const rng = createRng(909)
    const count = 320
    const positions = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const f = 0.02 + rng() * 0.95
      const r = radiusAt(f) * (0.86 + rng() * 0.18)
      const a = rng() * Math.PI * 2
      positions[i * 3] = Math.cos(a) * r
      positions[i * 3 + 1] = Y_BASE + f * FOLIAGE + (rng() - 0.5) * 0.06
      positions[i * 3 + 2] = Math.sin(a) * r
      phases[i] = rng() * Math.PI * 2
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    return geo
  }, [])

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    if (bulbs.current) {
      bulbData.forEach((b, i) => {
        dummy.position.set(...b.position)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        bulbs.current!.setMatrixAt(i, dummy.matrix)
        color.setRGB(b.base[0] * 2.8, b.base[1] * 2.8, b.base[2] * 2.8)
        bulbs.current!.setColorAt(i, color)
      })
      bulbs.current.instanceMatrix.needsUpdate = true
    }
    if (ornaments.current) {
      ornamentData.forEach((o, i) => {
        dummy.position.set(...o.position)
        dummy.scale.setScalar(o.size / 0.05)
        dummy.updateMatrix()
        ornaments.current!.setMatrixAt(i, dummy.matrix)
        ornaments.current!.setColorAt(i, color.set(o.color))
      })
      ornaments.current.instanceMatrix.needsUpdate = true
      if (ornaments.current.instanceColor) ornaments.current.instanceColor.needsUpdate = true
    }
    if (crowns.current) {
      ornamentData.forEach((o, i) => {
        dummy.position.set(...o.position)
        dummy.position.y += o.size + 0.005
        dummy.scale.setScalar(o.size / 0.05)
        dummy.updateMatrix()
        crowns.current!.setMatrixAt(i, dummy.matrix)
      })
      crowns.current.instanceMatrix.needsUpdate = true
    }
    if (snowCap.current) {
      snowCapData.forEach((cap, i) => {
        dummy.position.set(...cap.position)
        dummy.scale.set(cap.size * 1.6, cap.size * 0.7, cap.size * 1.6)
        dummy.updateMatrix()
        snowCap.current!.setMatrixAt(i, dummy.matrix)
      })
      snowCap.current.instanceMatrix.needsUpdate = true
    }
  }, [bulbData, ornamentData, snowCapData])

  const twinkleColor = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock, viewport }) => {
    const t = clock.elapsedTime
    const morph = galaxyMorph.value
    // 星河展开时实体树渐隐；凝聚回树时伴随一道香槟金微光重新凝实
    const opacity = 1 - smooth(0.12, 0.7, morph)
    for (const mat of fadeMaterials) mat.opacity = opacity
    mats.pine.alphaTest = Math.max(0.001, opacity*0.32)
    if (root.current) root.current.visible = opacity > 0.004
    glintMaterial.opacity = Math.sin(morph * Math.PI) * 0.55
    starburstMaterial.opacity = 0.95 * opacity * arrival.star
    starGlowMaterial.opacity = 0.5 * opacity * arrival.star
    if (opacity <= 0.004) return

    if (bulbs.current) {
      bulbData.forEach((b, i) => {
        const power = arrival.tree === 1 ? 1 : bulbPower(i / (bulbData.length - 1))
        const shimmer = 0.78 + 0.22 * Math.sin(t * b.speed + b.phase)
        const k = 0.045 + 2.55 * power * shimmer
        twinkleColor.setRGB(b.base[0] * k, b.base[1] * k, b.base[2] * k)
        bulbs.current!.setColorAt(i, twinkleColor)
      })
      bulbs.current.instanceColor!.needsUpdate = true
    }
    mats.star.emissiveIntensity = 0.05 + arrival.star * (0.9 + Math.sin(t * 1.6) * 0.22)
    if (glitterMaterial.current) {
      glitterMaterial.current.uniforms.uPixelRatio.value = viewport.dpr
      glitterMaterial.current.uniforms.uTime.value = t
      glitterMaterial.current.uniforms.uOpacity.value = opacity * arrival.tree
    }
  })

  const gifts = useMemo<GiftSpec[]>(
    () => [
      { pos: [0.62, 0, 0.55], size: [0.34, 0.22, 0.3], rot: 0.35, box: mats.velvet.red, ribbon: mats.gold },
      { pos: [-0.66, 0, 0.42], size: [0.28, 0.18, 0.28], rot: -0.5, box: mats.velvet.cream, ribbon: mats.velvet.red },
      { pos: [0.2, 0, 0.82], size: [0.24, 0.14, 0.22], rot: 0.1, box: mats.velvet.green, ribbon: mats.gold },
      { pos: [-0.3, 0, 0.86], size: [0.2, 0.12, 0.2], rot: 0.8, box: mats.velvet.gold, ribbon: mats.velvet.red },
      { pos: [0.91, 0, 0.19], size: [0.26, 0.2, 0.26], rot: -0.2, box: mats.velvet.green, ribbon: mats.gold },
    ],
    [mats],
  )

  const skirt = useMemo(() => treeSkirt(gifts), [gifts])
  const polaroidSpots = useMemo(
    () => [
      { f: 0.16, a: 1.1 },
      { f: 0.34, a: 2.4 },
      { f: 0.5, a: 0.35 },
      { f: 0.28, a: 4.2 },
      { f: 0.62, a: 5.3 },
    ],
    [],
  )

  const openPhoto = (memoryId: string) => {
    openModal({ type: 'photo', index: Math.max(0, memories.findIndex((item) => item.id === memoryId)) })
  }

  const openGift = (index: number) => {
    if (giftTimer.current !== null) window.clearTimeout(giftTimer.current)
    giftTimer.current = window.setTimeout(() => {
      giftTimer.current = null
      if (useSceneStore.getState().isGalaxyMode || useInteractionStore.getState().modal) return
      if (index === 0) openModal({ type: 'coupon', couponId: pickCoupon(['supper', 'trip']) })
      else openModal({ type: 'keepsake', id: 'gift' + (index + 1) })
    }, 390)
  }

  return (
    <>
      <group ref={root} position={[TREE.x, 0, TREE.z]}>
        {/* 树干、树裙 */}
        <mesh position={[0, 0.22, 0]} material={mats.woodDark} castShadow>
          <cylinderGeometry args={[0.075, 0.09, 0.44, 12]} />
        </mesh>
        <mesh geometry={skirt.fabric} material={mats.knitCream} receiveShadow />
        <mesh geometry={skirt.embroidery} material={mats.gold} receiveShadow />

        {/* 树冠内芯，避免透光 */}
        {[0, 0.25, 0.5, 0.75].map((f, i) => (
          <mesh key={i} position={[0, Y_BASE + f * FOLIAGE + 0.2, 0]} material={mats.pineDark} castShadow>
            <coneGeometry args={[radiusAt(f) * 0.72, 0.55, 14]} />
          </mesh>
        ))}
        <mesh position={[0, Y_BASE + 0.9 * FOLIAGE + 0.15, 0]} material={mats.pineDark}>
          <coneGeometry args={[0.07, 0.34, 10]} />
        </mesh>

        {/* 蓬松松枝 */}
        <instancedMesh ref={boughs} args={[boughGeo, mats.pine, boughCount]} castShadow receiveShadow />

        <mesh geometry={garland} material={mats.ribbon} receiveShadow />
        <mesh geometry={cable} material={mats.wire} />
        <instancedMesh ref={crowns} args={[undefined, mats.gold, ornamentData.length]}>
          <cylinderGeometry args={[0.01,0.014,0.014,12]} />
        </instancedMesh>

        {/* 螺旋暖白微灯珠 */}
        <instancedMesh ref={bulbs} args={[undefined, mats.bulb, bulbData.length]}>
          <sphereGeometry args={[0.011, 8, 8]} />
        </instancedMesh>

        {/* 玻璃金属彩球 */}
        <instancedMesh ref={ornaments} args={[undefined, mats.ornament, ornamentData.length]} castShadow>
          <sphereGeometry args={[0.05, 24, 24]} />
        </instancedMesh>

        {/* 枝梢微微积雪 */}
        <instancedMesh ref={snowCap} args={[undefined, mats.snow, snowCapData.length]}>
          <sphereGeometry args={[1, 10, 8]} />
        </instancedMesh>

        {/* 金粉闪点 */}
        <points geometry={glitter}>
          <shaderMaterial
            ref={glitterMaterial}
            vertexShader={GLITTER_VERT}
            fragmentShader={GLITTER_FRAG}
            uniforms={glitterUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>

        {/* 树枝拍立得 */}
        <InteractiveSpot spot={SPOTS.treePolaroid} onTrigger={() => openPhoto(treeMemories[0].id)}>
          {treeMemories.map((memory, i) => {
            const spot = polaroidSpots[i]
            const r = radiusAt(spot.f) + 0.104
            const y = Y_BASE + spot.f * FOLIAGE - 0.06
            return (
              <group
                key={memory.id}
                position={[Math.cos(spot.a) * r, y, Math.sin(spot.a) * r]}
                rotation={[0, -spot.a + Math.PI / 2, (i % 2 === 0 ? 1 : -1) * 0.12]}
                userData={{ onSelect: () => openPhoto(memory.id) }}
              >
                <mesh position={[0, 0.093, 0]} material={mats.string} raycast={() => null}>
                  <cylinderGeometry args={[0.002, 0.002, 0.06, 4]} />
                </mesh>
                <mesh material={mats.card}>
                  <boxGeometry args={[0.114, 0.138, 0.002]} />
                </mesh>
                <mesh position={[0, 0.008, 0.0025]} material={mats.polaroids[i]}>
                  <planeGeometry args={[0.099, 0.099]} />
                </mesh>
                {/* 隐形热区：让小小的拍立得更容易点中 */}
                <mesh>
                  <planeGeometry args={[0.17, 0.19]} />
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
              </group>
            )
          })}
        </InteractiveSpot>

        {/* 同一处探索点，五个礼盒可单独拆开。 */}
        <InteractiveSpot spot={SPOTS.giftBox} onTrigger={() => openGift(0)}>
          {gifts.map((gift, index) => (
            <GiftBox key={index} gift={gift} onSelect={() => openGift(index)} />
          ))}
        </InteractiveSpot>

        {/* 树顶发光大星：点击即化作星河 */}
        <InteractiveSpot spot={SPOTS.treeStar} onTrigger={toggleGalaxy}>
          <group position={[0, Y_BASE + FOLIAGE + 0.16, 0]}>
            <mesh geometry={starGeo} material={mats.star} />
            {/* 锐利的香槟金十字星芒 + 克制的柔光，不再是一团过曝白块 */}
            <sprite scale={[0.95, 0.95, 1]} material={starburstMaterial} />
            <sprite scale={[0.42, 0.42, 1]} material={starGlowMaterial} />
          </group>
        </InteractiveSpot>

        {/* 树梢缓缓上升的细碎金尘 */}
        <Sparkles count={26} scale={[0.75, 1.1, 0.75]} position={[0, Y_BASE + FOLIAGE + 0.42, 0]} size={1.8} speed={0.45} opacity={0.8} color="#ffd68a" />
      </group>

      {/* 凝聚回树时的一道香槟金微光 */}
      <sprite position={[TREE.x, 1.5, TREE.z]} scale={[3.6, 3.6, 1]} material={glintMaterial} renderOrder={7} />
    </>
  )
}
