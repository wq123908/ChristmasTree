import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { coupleConfig } from '../../data/coupleConfig'
import { SPOTS } from '../../data/spots'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { musicEngine } from '../../systems/musicBox'
import { pickCoupon } from '../../systems/surprises'
import { createVinylTexture } from '../../textures/graphics'
import { getGlowTexture } from '../assets'
import { galaxyMorph } from '../galaxyState'
import { InteractiveSpot } from '../InteractiveSpot'
import { getMaterials } from '../materials'
import { WBox, WBoxFromTo } from '../WBox'

const FLAME_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.0;
      a *= 0.5;
    }
    return v;
  }
  void main() {
    vec2 uv = vUv;
    float n = fbm(vec2(uv.x * 3.2 + uSeed, uv.y * 2.6 - uTime * 1.7));
    float width = 0.5 * (1.0 - uv.y * 0.75);
    float shape = 1.0 - smoothstep(0.0, width, abs(uv.x - 0.5));
    float flame = shape * (n * 1.5 + 0.3) * (1.0 - uv.y * 0.9);
    flame = smoothstep(0.2, 0.8, flame);
    vec3 col = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.68, 0.2), flame);
    col = mix(col, vec3(1.0, 0.94, 0.7), smoothstep(0.65, 1.0, flame));
    gl_FragColor = vec4(col * 2.4 * flame, flame);
  }
`

function Flames() {
  const materials = useRef<THREE.ShaderMaterial[]>([])
  const uniforms = useMemo(
    () => [
      { uTime: { value: 0 }, uSeed: { value: 0 } },
      { uTime: { value: 0 }, uSeed: { value: 7.3 } },
      { uTime: { value: 0 }, uSeed: { value: 15.1 } },
    ],
    [],
  )
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    materials.current.forEach((mat) => {
      if (mat) mat.uniforms.uTime.value = t
    })
  })
  const planes: { pos: [number, number, number]; rot: [number, number, number] }[] = [
    { pos: [3.76, 0.36, -0.2], rot: [0, -Math.PI / 2, 0] },
    { pos: [3.7, 0.34, -0.3], rot: [0, -Math.PI / 2 + 0.5, 0] },
    { pos: [3.72, 0.34, -0.1], rot: [0, -Math.PI / 2 - 0.5, 0] },
  ]
  return (
    <>
      {planes.map((p, i) => (
        <mesh key={i} position={p.pos} rotation={p.rot}>
          <planeGeometry args={[0.62, 0.62]} />
          <shaderMaterial
            ref={(mat) => {
              if (mat) materials.current[i] = mat
            }}
            vertexShader={FLAME_VERT}
            fragmentShader={FLAME_FRAG}
            uniforms={uniforms[i]}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </>
  )
}

function Stocking({ shake }: { shake: React.MutableRefObject<number> }) {
  const m = getMaterials()
  const group = useRef<THREE.Group>(null)
  const red = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7d1a17', roughness: 0.9 }), [])
  const geometry = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.34)
    s.lineTo(0.13, 0.34)
    s.lineTo(0.13, 0.1)
    s.quadraticCurveTo(0.14, 0.02, 0.22, -0.01)
    s.quadraticCurveTo(0.31, -0.04, 0.3, -0.1)
    s.quadraticCurveTo(0.28, -0.16, 0.16, -0.16)
    s.lineTo(0.04, -0.16)
    s.quadraticCurveTo(0, -0.16, 0, -0.1)
    s.lineTo(0, 0.34)
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 })
    geo.translate(-0.13, 0, -0.02)
    return geo
  }, [])

  useFrame(({ clock }) => {
    if (!group.current || shake.current < 0) return
    const t = clock.getElapsedTime() - shake.current
    if (t > 0.9) {
      group.current.rotation.set(0, -Math.PI / 2, 0)
      shake.current = -1
      return
    }
    const k = 1 - t / 0.9
    group.current.rotation.set(0, -Math.PI / 2, Math.sin(t * 24) * 0.22 * k)
  })

  return (
    <group ref={group} position={[3.455, 0.94, -0.6]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh geometry={geometry} material={red} castShadow />
      <WBox size={[0.17, 0.07, 0.065]} position={[0, 0.33, 0]} material={m.knitCream} />
    </group>
  )
}

function MantelCandles() {
  const m = getMaterials()
  const glow = getGlowTexture()
  const wax = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#f6ecd6', roughness: 0.6, emissive: '#ff9a3c', emissiveIntensity: 0.25 }),
    [],
  )
  const flame = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.7) }), [])
  const candles: { z: number; h: number }[] = [
    { z: -0.78, h: 0.16 },
    { z: -0.64, h: 0.1 },
    { z: 0.5, h: 0.14 },
    { z: 0.63, h: 0.09 },
  ]
  return (
    <>
      {candles.map((c, i) => (
        <group key={i} position={[3.62, 1.38, c.z]}>
          <mesh position={[0, c.h / 2, 0]} material={wax}>
            <cylinderGeometry args={[0.022, 0.024, c.h, 14]} />
          </mesh>
          <mesh position={[0, c.h + 0.022, 0]} material={flame}>
            <coneGeometry args={[0.008, 0.032, 8]} />
          </mesh>
          <sprite position={[0, c.h + 0.03, 0]} scale={[0.2, 0.2, 1]}>
            <spriteMaterial map={glow} color="#ffb866" opacity={0.55} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        </group>
      ))}
      {/* 壁炉上方的小松枝花环 */}
      <group position={[3.685, 2.2, -0.2]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={m.pine}>
          <torusGeometry args={[0.24, 0.06, 12, 30]} />
        </mesh>
        <WBox size={[0.09, 0.05, 0.03]} position={[-0.045, -0.25, 0.05]} material={m.knitRed} />
        <WBox size={[0.09, 0.05, 0.03]} position={[0.045, -0.25, 0.05]} material={m.knitRed} />
      </group>
      <WBox size={[0.02, 0.02, 0.02]} position={[3.6, 1.4, 0.1]} material={m.brass} />
    </>
  )
}

function Sofa() {
  const m = getMaterials()
  return (
    <group>
      {/* 底座、靠背与扶手 */}
      <RoundedBox args={[0.9, 0.34, 1.8]} radius={0.07} smoothness={4} position={[1.9, 0.25, -0.2]} material={m.fabric} castShadow receiveShadow />
      <RoundedBox args={[0.2, 0.66, 1.8]} radius={0.08} smoothness={4} position={[1.55, 0.6, -0.2]} material={m.fabric} castShadow receiveShadow />
      <RoundedBox args={[0.9, 0.44, 0.2]} radius={0.08} smoothness={4} position={[1.9, 0.47, -1.0]} material={m.fabric} castShadow receiveShadow />
      <RoundedBox args={[0.9, 0.44, 0.2]} radius={0.08} smoothness={4} position={[1.9, 0.47, 0.6]} material={m.fabric} castShadow receiveShadow />
      {/* 坐垫与靠垫 */}
      <RoundedBox args={[0.66, 0.14, 0.78]} radius={0.06} smoothness={4} position={[1.98, 0.49, -0.58]} material={m.knitCream} castShadow receiveShadow />
      <RoundedBox args={[0.66, 0.14, 0.78]} radius={0.06} smoothness={4} position={[1.98, 0.49, 0.18]} material={m.knitCream} castShadow receiveShadow />
      <RoundedBox args={[0.16, 0.42, 0.76]} radius={0.07} smoothness={4} position={[1.7, 0.76, -0.58]} rotation={[0, 0, 0.1]} material={m.fabric} castShadow />
      <RoundedBox args={[0.16, 0.42, 0.76]} radius={0.07} smoothness={4} position={[1.7, 0.76, 0.18]} rotation={[0, 0, 0.1]} material={m.fabric} castShadow />
      {/* 抱枕与针织毛毯 */}
      <RoundedBox args={[0.12, 0.32, 0.32]} radius={0.05} smoothness={4} position={[1.84, 0.72, -0.84]} rotation={[0.1, 0.3, 0.2]} material={m.knitRed} castShadow />
      <RoundedBox args={[0.12, 0.32, 0.32]} radius={0.05} smoothness={4} position={[1.86, 0.72, 0.4]} rotation={[-0.1, -0.25, 0.2]} material={m.knitMustard} castShadow />
      <RoundedBox args={[0.52, 0.05, 0.3]} radius={0.02} smoothness={3} position={[2.02, 0.71, 0.6]} material={m.knitGreen} castShadow />
      <RoundedBox args={[0.52, 0.36, 0.05]} radius={0.02} smoothness={3} position={[2.02, 0.55, 0.725]} material={m.knitGreen} castShadow />
      {/* 沙发脚 */}
      {[
        [1.55, -1.0],
        [2.25, -1.0],
        [1.55, 0.6],
        [2.25, 0.6],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.04, z]} material={m.woodDark}>
          <cylinderGeometry args={[0.025, 0.02, 0.08, 10]} />
        </mesh>
      ))}
    </group>
  )
}

function CoffeeTable() {
  const m = getMaterials()
  const openModal = useInteractionStore((s) => s.openModal)
  const [burst, setBurst] = useState(false)
  const cocoa = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4a2a1a', roughness: 0.35 }), [])
  const cookie = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b9804a', roughness: 0.9 }), [])
  const mugs: [number, number][] = [
    [2.78, -0.33],
    [3.03, -0.07],
  ]

  const trigger = () => {
    setBurst(true)
    window.setTimeout(() => setBurst(false), 2800)
    window.setTimeout(() => openModal({ type: 'cocoa' }), 900)
  }

  return (
    <group>
      <mesh position={[2.9, 0.42, -0.2]} material={m.wood} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.42, 0.04, 40]} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + 0.4
        return (
          <mesh key={i} position={[2.9 + Math.cos(a) * 0.26, 0.2, -0.2 + Math.sin(a) * 0.26]} rotation={[Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]} material={m.woodDark} castShadow>
            <cylinderGeometry args={[0.022, 0.018, 0.4, 10]} />
          </mesh>
        )
      })}
      {/* 两杯冒热气的热可可 */}
      <InteractiveSpot
        spot={SPOTS.cocoa}
        onTrigger={trigger}
        hit={{ position: [2.9, 0.52, -0.2], size: [0.52, 0.24, 0.58] }}
      >
        {mugs.map(([x, z], i) => (
          <group key={i} position={[x, 0.44, z]}>
            <mesh position={[0, 0.045, 0]} material={m.ceramic} castShadow>
              <cylinderGeometry args={[0.044, 0.038, 0.09, 20]} />
            </mesh>
            <mesh position={[0, 0.086, 0]} material={cocoa}>
              <cylinderGeometry args={[0.039, 0.039, 0.006, 20]} />
            </mesh>
            <mesh position={[0.05, 0.045, 0]} rotation={[0, 0, 0]} material={m.ceramic}>
              <torusGeometry args={[0.024, 0.007, 8, 16]} />
            </mesh>
            <Sparkles
              count={burst ? 26 : 9}
              scale={burst ? [0.12, 0.5, 0.12] : [0.07, 0.26, 0.07]}
              position={[0, burst ? 0.34 : 0.24, 0]}
              size={burst ? 2.6 : 1.3}
              speed={burst ? 1.4 : 0.55}
              opacity={burst ? 0.8 : 0.35}
              color="#fff6ea"
              raycast={() => null}
            />
          </group>
        ))}
      </InteractiveSpot>
      {/* 饼干盘 */}
      <group position={[2.95, 0.44, -0.36]}>
        <mesh position={[0, 0.006, 0]} material={m.ceramic}>
          <cylinderGeometry args={[0.09, 0.075, 0.012, 24]} />
        </mesh>
        {[
          [0.02, 0.02],
          [-0.03, -0.01],
          [0.0, -0.035],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.02 + i * 0.004, z]} material={cookie}>
            <cylinderGeometry args={[0.026, 0.026, 0.008, 12]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

let noteTexture: THREE.CanvasTexture | null = null
function getNoteTexture() {
  if (noteTexture) return noteTexture
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.font = '96px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffd98a'
  ctx.shadowColor = 'rgba(255, 190, 110, 0.9)'
  ctx.shadowBlur = 14
  ctx.fillText('♪', 64, 68)
  noteTexture = new THREE.CanvasTexture(canvas)
  noteTexture.colorSpace = THREE.SRGBColorSpace
  return noteTexture
}

/** 唱片转动时飘起的淡金色音符 */
function NoteParticles() {
  const playing = useAmbienceStore((s) => s.musicPlaying)
  const sprites = useRef<(THREE.Sprite | null)[]>([])
  const texture = useMemo(getNoteTexture, [])
  const seeds = useMemo(
    () => Array.from({ length: 7 }, (_, i) => ({ phase: i / 7, sway: 0.6 + i * 0.17, drift: (i % 3) - 1 })),
    [],
  )
  useFrame(({ clock }) => {
    if (!playing) return
    const t = clock.getElapsedTime()
    seeds.forEach((seed, i) => {
      const sprite = sprites.current[i]
      if (!sprite) return
      const p = (t * 0.32 + seed.phase) % 1
      sprite.position.set(
        -0.04 + seed.drift * 0.1 + Math.sin(t * seed.sway + i) * 0.07,
        0.72 + p * 0.95,
        Math.cos(t * seed.sway * 0.8 + i) * 0.07,
      )
      sprite.material.opacity = Math.sin(Math.PI * p) * 0.9
      const s = 0.06 + p * 0.05
      sprite.scale.set(s, s, 1)
    })
  })
  if (!playing) return null
  return (
    <>
      {seeds.map((_, i) => (
        <sprite
          key={i}
          ref={(sprite) => {
            sprites.current[i] = sprite
          }}
          position={[-0.04, 0.75, 0]}
        >
          <spriteMaterial map={texture} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </>
  )
}

function RecordPlayer() {
  const m = getMaterials()
  const vinyl = useMemo(() => createVinylTexture(), [])
  const disc = useRef<THREE.Mesh>(null)
  const playing = useAmbienceStore((s) => s.musicPlaying)
  const trackIndex = useAmbienceStore((s) => s.trackIndex)
  const setMusic = useAmbienceStore((s) => s.setMusic)
  const showToast = useInteractionStore((s) => s.showToast)

  useFrame((_, delta) => {
    if (disc.current && playing) disc.current.rotation.y -= delta * 1.8
  })

  const trigger = () => {
    const { playlist } = coupleConfig
    const next = playing ? (trackIndex + 1) % playlist.length : trackIndex % playlist.length
    const item = playlist[next]
    musicEngine.play(item)
    setMusic(true, next)
    showToast(playing ? `切到下一首 · ${item.title}` : `正在播放 · ${item.title}`)
  }

  return (
    <group position={[1.9, 0, 1.15]}>
      {/* 边几 */}
      <mesh position={[0, 0.55, 0]} material={m.wood} castShadow receiveShadow>
        <cylinderGeometry args={[0.27, 0.27, 0.03, 32]} />
      </mesh>
      <mesh position={[0, 0.275, 0]} material={m.woodDark} castShadow>
        <cylinderGeometry args={[0.03, 0.045, 0.55, 12]} />
      </mesh>
      <mesh position={[0, 0.012, 0]} material={m.woodDark}>
        <cylinderGeometry args={[0.17, 0.19, 0.024, 24]} />
      </mesh>
      {/* 唱机 */}
      <InteractiveSpot
        spot={SPOTS.record}
        onTrigger={trigger}
        hit={{ position: [0, 0.62, 0], size: [0.5, 0.34, 0.42] }}
      >
        <WBox size={[0.38, 0.08, 0.3]} position={[0, 0.605, 0]} material={m.woodDark} cast />
        <mesh ref={disc} position={[-0.04, 0.652, 0]} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.135, 0.135, 0.012, 40]} />
          <meshStandardMaterial map={vinyl} roughness={0.35} />
        </mesh>
        <mesh position={[0.14, 0.67, 0.11]} rotation={[0.2, 0, 0.5]} material={m.brass}>
          <cylinderGeometry args={[0.005, 0.005, 0.2, 8]} />
        </mesh>
        <mesh position={[0.14, 0.65, 0.12]} material={m.brass}>
          <cylinderGeometry args={[0.018, 0.018, 0.02, 12]} />
        </mesh>
        <mesh position={[0.13, 0.652, -0.1]} material={m.brass}>
          <cylinderGeometry args={[0.014, 0.014, 0.016, 12]} />
        </mesh>
      </InteractiveSpot>
      <NoteParticles />
    </group>
  )
}

/** 右侧壁炉与毛毯沙发角：跳动火光、圣诞袜、茶几热可可、黑胶唱片机 */
export function FireplaceSofa() {
  const m = getMaterials()
  const openModal = useInteractionStore((s) => s.openModal)
  const fireLight = useRef<THREE.PointLight>(null)
  const clockTime = useRef(0)
  const stockingShake = useRef(-1)
  const ember = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#2a0d05', emissive: '#ff5a14', emissiveIntensity: 2.2, roughness: 1 }),
    [],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    clockTime.current = t
    if (fireLight.current) {
      // 星河态只保留壁炉的微弱余烬
      fireLight.current.intensity = (16 + Math.sin(t * 7.3) * 1.3 + Math.sin(t * 13.7) * 0.8 + Math.sin(t * 3.1) * 1.1) * (1 - 0.72 * galaxyMorph.value)
    }
  })

  return (
    <group>
      {/* 壁炉砖体 */}
      <WBoxFromTo from={[3.55, 0, -1.1]} to={[4, 0.98, -0.72]} material={m.brick} tile={0.8} cast />
      <WBoxFromTo from={[3.55, 0, 0.32]} to={[4, 0.98, 0.7]} material={m.brick} tile={0.8} cast />
      <WBoxFromTo from={[3.55, 0.98, -1.1]} to={[4, 1.3, 0.7]} material={m.brick} tile={0.8} cast />
      <WBoxFromTo from={[3.72, 1.38, -0.95]} to={[4, 3.4, 0.55]} material={m.brick} tile={0.8} cast />
      <WBoxFromTo from={[3.94, 0, -0.72]} to={[4, 0.98, 0.32]} material={m.dark} />
      {/* 炉前石板与木质壁炉架 */}
      <WBoxFromTo from={[3.25, 0, -1.2]} to={[4, 0.05, 0.8]} material={m.stone} />
      <WBoxFromTo from={[3.47, 1.3, -1.2]} to={[4, 1.38, 0.8]} material={m.wood} cast />
      {/* 木柴与余烬 */}
      <mesh position={[3.76, 0.12, -0.2]} rotation={[Math.PI / 2, 0, 0.25]} material={m.woodDark}>
        <cylinderGeometry args={[0.05, 0.055, 0.5, 10]} />
      </mesh>
      <mesh position={[3.82, 0.12, -0.24]} rotation={[Math.PI / 2, 0, -0.35]} material={m.woodDark}>
        <cylinderGeometry args={[0.045, 0.05, 0.46, 10]} />
      </mesh>
      <mesh position={[3.78, 0.2, -0.2]} rotation={[Math.PI / 2, 0, 0.05]} material={m.woodDark}>
        <cylinderGeometry args={[0.04, 0.045, 0.42, 10]} />
      </mesh>
      <mesh position={[3.78, 0.07, -0.2]} scale={[1, 0.35, 1.8]} material={ember}>
        <sphereGeometry args={[0.16, 16, 12]} />
      </mesh>
      <Flames />
      <pointLight
        ref={fireLight}
        castShadow
        position={[3.7, 0.4, -0.2]}
        color="#ff7a2f"
        intensity={16}
        distance={9}
        decay={2}
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.003}
        shadow-radius={5}
      />

      {/* 圣诞袜：摇一摇抽出兑换券 */}
      <InteractiveSpot
        spot={SPOTS.stocking}
        onTrigger={() => {
          stockingShake.current = clockTime.current
          window.setTimeout(() => openModal({ type: 'coupon', couponId: pickCoupon(['hug', 'movie']) }), 900)
        }}
        hit={{ position: [3.44, 0.95, -0.58], size: [0.14, 0.56, 0.4] }}
      >
        <Stocking shake={stockingShake} />
      </InteractiveSpot>
      <MantelCandles />

      <Sofa />
      <CoffeeTable />
      <RecordPlayer />
    </group>
  )
}
