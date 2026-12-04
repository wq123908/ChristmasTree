import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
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
import { getMaterials } from '../materials'
import { FOLIAGE, radiusAt, Y_BASE } from '../treeShape'
import { WBox } from '../WBox'

type GiftSpec = {
  pos: [number, number, number]
  size: [number, number, number]
  rot: number
  box: THREE.Material
  ribbon: THREE.Material
}

function createBoughGeometry() {
  const geo = new THREE.ConeGeometry(0.2, 1, 7, 4)
  geo.translate(0, 0.5, 0)
  geo.rotateZ(-Math.PI / 2)
  geo.scale(1, 0.55, 1)
  const rng = createRng(66)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    if (x < 0.02) continue
    pos.setXYZ(
      i,
      x + (rng() - 0.5) * 0.05,
      pos.getY(i) + (rng() - 0.5) * 0.05 - x * x * 0.08,
      pos.getZ(i) + (rng() - 0.5) * 0.05,
    )
  }
  geo.computeVertexNormals()
  return geo
}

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

function GiftBox({ gift, shake }: { gift: GiftSpec; shake?: React.MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!shake || !group.current) return
    const start = shake.current
    if (start < 0) return
    const t = clock.getElapsedTime() - start
    if (t > 0.9) {
      group.current.rotation.z = 0
      group.current.position.y = gift.pos[1]
      shake.current = -1
      return
    }
    const k = 1 - t / 0.9
    group.current.rotation.z = Math.sin(t * 26) * 0.16 * k
    group.current.position.y = gift.pos[1] + Math.abs(Math.sin(t * 13)) * 0.05 * k
  })
  return (
    <group ref={group} position={gift.pos} rotation={[0, gift.rot, 0]}>
      <WBox size={gift.size} position={[0, gift.size[1] / 2 + 0.024, 0]} material={gift.box} cast />
      <WBox size={[gift.size[0] + 0.006, gift.size[1] + 0.006, 0.014]} position={[0, gift.size[1] / 2 + 0.024, 0]} material={gift.ribbon} />
      <WBox size={[0.014, gift.size[1] + 0.006, gift.size[2] + 0.006]} position={[0, gift.size[1] / 2 + 0.024, 0]} material={gift.ribbon} />
      <WBox size={[0.05, 0.02, 0.02]} position={[-0.022, gift.size[1] + 0.036, 0]} rotation={[0, 0, 0.35]} material={gift.ribbon} />
      <WBox size={[0.05, 0.02, 0.02]} position={[0.022, gift.size[1] + 0.036, 0]} rotation={[0, 0, -0.35]} material={gift.ribbon} />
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

const LIGHT_INTENSITY = [1.1, 1.9, 2.8, 1.4]

/** 客厅中央的圣诞树（星河之核）：蓬松松枝、闪烁串灯、彩球、拍立得、礼盒与树顶星 */
export function ChristmasTree() {
  const m = getMaterials()
  const glow = getGlowTexture()
  const starburst = getStarburstTexture()
  const openModal = useInteractionStore((s) => s.openModal)
  const discover = useInteractionStore((s) => s.discover)
  const setSpotHidden = useInteractionStore((s) => s.setSpotHidden)
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const toggleGalaxy = useSceneStore((s) => s.toggleGalaxy)
  const root = useRef<THREE.Group>(null)
  const boughs = useRef<THREE.InstancedMesh>(null)
  const bulbs = useRef<THREE.InstancedMesh>(null)
  const ornaments = useRef<THREE.InstancedMesh>(null)
  const snowCap = useRef<THREE.InstancedMesh>(null)
  const glitterMaterial = useRef<THREE.ShaderMaterial>(null)
  const clockTime = useRef(0)
  const giftShake = useRef(-1)
  const lightRefs = useRef<(THREE.PointLight | null)[]>([])

  const boughGeo = useMemo(createBoughGeometry, [])
  const starGeo = useMemo(createStarGeometry, [])

  // 树自己的材质（不与房间共享），星河展开时整体渐隐
  const mats = useMemo(() => {
    const clone = (source: THREE.MeshStandardMaterial) => {
      const mat = source.clone()
      mat.transparent = true
      return mat
    }
    const pine = clone(m.pine)
    const pineDark = clone(m.pine)
    pineDark.color = new THREE.Color('#5d7a66')
    const knitCream = clone(m.knitCream)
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
    const card = new THREE.MeshStandardMaterial({ color: '#fbf7ef', roughness: 0.8, side: THREE.DoubleSide, transparent: true })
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
    return { pine, pineDark, knitCream, woodDark, gold, ornament, bulb, card, string, snow, star, velvet, polaroids }
  }, [m])
  const fadeMaterials = useMemo(
    () => [
      mats.pine,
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
    for (let t = 0; t < 16; t++) total += Math.round(44 - (t / 15) * 30)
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
      const l = 0.5 + rng() * 0.5
      color.setRGB(l * 0.96, l, l * 0.94)
      mesh.setColorAt(index, color)
      index++
    }

    for (let t = 0; t < 16; t++) {
      const f = t / 15
      const count = Math.round(44 - f * 30)
      const y = Y_BASE + f * FOLIAGE
      const r = radiusAt(f)
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + t * 0.9 + (rng() - 0.5) * 0.24
        const droop = 0.5 - f * 0.38 + (rng() - 0.5) * 0.12
        const length = r * (0.95 + rng() * 0.2)
        const width = 0.92 - f * 0.42
        const origin = new THREE.Vector3(Math.cos(angle) * 0.03, y, Math.sin(angle) * 0.03)
        place(angle, droop, length, width, origin)
        // 每根主枝再分出两根小枝，让树冠更蓬松
        const mid = new THREE.Vector3(
          origin.x + Math.cos(angle) * length * 0.45,
          origin.y - Math.sin(droop) * length * 0.45,
          origin.z + Math.sin(angle) * length * 0.45,
        )
        place(angle + 0.55, droop + 0.18, length * 0.55, width * 0.8, mid)
        place(angle - 0.55, droop + 0.18, length * 0.55, width * 0.8, mid)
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

  const ornamentData = useMemo(() => {
    const rng = createRng(91)
    const palette = ['#c8202a', '#e9b54b', '#f4e4c4', '#d7dce3', '#b3202a', '#f0cf7d']
    return Array.from({ length: 54 }, () => {
      const f = 0.03 + rng() * 0.87
      const r = radiusAt(f) - 0.03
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
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    clockTime.current = t
    const morph = galaxyMorph.value
    // 星河展开时实体树渐隐；凝聚回树时伴随一道香槟金微光重新凝实
    const opacity = 1 - smooth(0.12, 0.7, morph)
    for (const mat of fadeMaterials) mat.opacity = opacity
    if (root.current) root.current.visible = opacity > 0.004
    glintMaterial.opacity = Math.sin(morph * Math.PI) * 0.55
    starburstMaterial.opacity = 0.95 * opacity
    starGlowMaterial.opacity = 0.5 * opacity
    lightRefs.current.forEach((light, i) => {
      if (light) light.intensity = LIGHT_INTENSITY[i] * opacity
    })
    if (opacity <= 0.004) return

    if (bulbs.current) {
      bulbData.forEach((b, i) => {
        const k = 0.55 + 0.45 * Math.sin(t * b.speed + b.phase)
        twinkleColor.setRGB(b.base[0] * 2.8 * k, b.base[1] * 2.8 * k, b.base[2] * 2.8 * k)
        bulbs.current!.setColorAt(i, twinkleColor)
      })
      bulbs.current.instanceColor!.needsUpdate = true
    }
    mats.star.emissiveIntensity = 0.9 + Math.sin(t * 1.6) * 0.22
    if (glitterMaterial.current) {
      glitterMaterial.current.uniforms.uTime.value = t
      glitterMaterial.current.uniforms.uOpacity.value = opacity
    }
  })

  const gifts = useMemo<GiftSpec[]>(
    () => [
      { pos: [0.62, 0, 0.55], size: [0.34, 0.22, 0.3], rot: 0.35, box: mats.velvet.red, ribbon: mats.gold },
      { pos: [-0.66, 0, 0.42], size: [0.28, 0.18, 0.28], rot: -0.5, box: mats.velvet.cream, ribbon: mats.velvet.red },
      { pos: [0.2, 0, 0.82], size: [0.24, 0.14, 0.22], rot: 0.1, box: mats.velvet.green, ribbon: mats.gold },
      { pos: [-0.3, 0, 0.86], size: [0.2, 0.12, 0.2], rot: 0.8, box: mats.velvet.gold, ribbon: mats.velvet.red },
      { pos: [0.82, 0, -0.12], size: [0.26, 0.2, 0.26], rot: -0.2, box: mats.velvet.green, ribbon: mats.gold },
    ],
    [mats],
  )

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

  return (
    <>
      <group ref={root} position={[TREE.x, 0, TREE.z]}>
        {/* 树干、树裙 */}
        <mesh position={[0, 0.22, 0]} material={mats.woodDark} castShadow>
          <cylinderGeometry args={[0.075, 0.09, 0.44, 12]} />
        </mesh>
        <mesh position={[0, 0.012, 0]} material={mats.knitCream} receiveShadow>
          <cylinderGeometry args={[1.1, 1.12, 0.024, 48]} />
        </mesh>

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

        {/* 树内三层由弱到强的暖琥珀点光：把树本身变成一个发光的暖光池 */}
        {[0.85, 1.55, 2.25].map((y, i) => (
          <pointLight
            key={y}
            ref={(node) => {
              lightRefs.current[i] = node
            }}
            position={[0, y, 0]}
            color={i === 2 ? '#ffbe78' : '#ffb060'}
            intensity={LIGHT_INTENSITY[i]}
            distance={[3.2, 3.6, 4.2][i]}
            decay={2}
          />
        ))}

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
            const r = radiusAt(spot.f) + 0.02
            const y = Y_BASE + spot.f * FOLIAGE - 0.06
            return (
              <group
                key={memory.id}
                position={[Math.cos(spot.a) * r, y, Math.sin(spot.a) * r]}
                rotation={[0, -spot.a + Math.PI / 2, (i % 2 === 0 ? 1 : -1) * 0.12]}
                onClick={(e) => {
                  e.stopPropagation()
                  if (e.delta > 6) return
                  discover(SPOTS.treePolaroid.id)
                  openPhoto(memory.id)
                }}
              >
                <mesh position={[0, 0.07, 0]} material={mats.string}>
                  <cylinderGeometry args={[0.002, 0.002, 0.06, 4]} />
                </mesh>
                <mesh material={mats.card}>
                  <planeGeometry args={[0.085, 0.1]} />
                </mesh>
                <mesh position={[0, 0.008, 0.0015]} material={mats.polaroids[i]}>
                  <planeGeometry args={[0.07, 0.07]} />
                </mesh>
                {/* 隐形热区：让小小的拍立得更容易点中 */}
                <mesh>
                  <planeGeometry args={[0.17, 0.19]} />
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
                </mesh>
              </group>
            )
          })}
        </InteractiveSpot>

        {/* 树下礼盒：第一个可交互，摇一摇抽出兑换券 */}
        <InteractiveSpot
          spot={SPOTS.giftBox}
          onTrigger={() => {
            giftShake.current = clockTime.current
            window.setTimeout(() => openModal({ type: 'coupon', couponId: pickCoupon(['supper', 'trip']) }), 900)
          }}
          hit={{ position: [0.62, 0.15, 0.55], size: [0.44, 0.32, 0.4] }}
        >
          <GiftBox gift={gifts[0]} shake={giftShake} />
        </InteractiveSpot>
        {gifts.slice(1).map((g, i) => (
          <GiftBox key={i} gift={g} />
        ))}

        {/* 树顶发光大星：点击即化作星河 */}
        <InteractiveSpot spot={SPOTS.treeStar} onTrigger={toggleGalaxy}>
          <group position={[0, Y_BASE + FOLIAGE + 0.16, 0]}>
            <mesh geometry={starGeo} material={mats.star} />
            {/* 锐利的香槟金十字星芒 + 克制的柔光，不再是一团过曝白块 */}
            <sprite scale={[0.95, 0.95, 1]} material={starburstMaterial} />
            <sprite scale={[0.42, 0.42, 1]} material={starGlowMaterial} />
            <pointLight
              ref={(node) => {
                lightRefs.current[3] = node
              }}
              color="#e8c98a"
              intensity={LIGHT_INTENSITY[3]}
              distance={4.5}
              decay={2}
            />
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
