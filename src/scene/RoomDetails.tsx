import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { galaxyMorph } from './galaxyState'
import { ROOM } from './layout'
import { getMaterials } from './materials'

const HX = ROOM.halfX
const HZ = ROOM.halfZ
const H = ROOM.height

type Box = [number, number, number, number, number, number]

type WallRun = {
  /** 墙面内表面法线朝向：+1 表示朝 +x / +z，-1 表示朝 -x / -z */
  axis: 'x' | 'z'
  face: number
  dir: 1 | -1
  from: number
  to: number
}

/** 护墙板：沿墙生成「椅线 + 下方线框面板」，全部用同一个 InstancedMesh 绘制 */
function useWainscoting(): Box[] {
  return useMemo(() => {
    const boxes: Box[] = []
    const depth = 0.014
    const railHeight = 0.035
    const railY = 0.98
    const panelTop = 0.86
    const panelBottom = 0.17
    const bar = 0.022

    const runs: WallRun[] = [
      { axis: 'x', face: -HX, dir: 1, from: -HZ, to: HZ },
      { axis: 'x', face: HX, dir: -1, from: -HZ, to: -1.25 },
      { axis: 'x', face: HX, dir: -1, from: 0.85, to: HZ },
      { axis: 'z', face: HZ, dir: -1, from: -HX, to: -0.62 },
      { axis: 'z', face: HZ, dir: -1, from: 0.62, to: HX },
      { axis: 'z', face: -HZ, dir: 1, from: -HX, to: 0.28 },
    ]

    const push = (run: WallRun, along: number, y: number, length: number, height: number) => {
      const offset = run.face + run.dir * (depth / 2)
      if (run.axis === 'x') boxes.push([offset, y, along, depth, height, length])
      else boxes.push([along, y, offset, length, height, depth])
    }

    for (const run of runs) {
      const length = run.to - run.from
      const center = (run.from + run.to) / 2
      // 椅线
      push(run, center, railY, length, railHeight)
      // 线框面板
      const count = Math.max(1, Math.round(length / 0.86))
      const width = length / count
      for (let i = 0; i < count; i++) {
        const c = run.from + width * (i + 0.5)
        const inner = width - 0.16
        const mid = (panelTop + panelBottom) / 2
        const height = panelTop - panelBottom
        push(run, c, panelTop, inner, bar)
        push(run, c, panelBottom, inner, bar)
        push(run, c - inner / 2 + bar / 2, mid, bar, height)
        push(run, c + inner / 2 - bar / 2, mid, bar, height)
      }
    }
    return boxes
  }, [])
}

/** 墙面与天花板的精致细节：护墙板线框、顶角线、木质横梁与洗墙暗藏灯带 */
export function RoomDetails() {
  const m = getMaterials()
  const panels = useWainscoting()
  const mesh = useRef<THREE.InstancedMesh>(null)
  const coveMaterial = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.42, 0.92) }), [])
  const coveA = useRef<THREE.PointLight>(null)
  const coveB = useRef<THREE.PointLight>(null)
  useFrame(() => {
    // 星河态：洗墙灯带收暗并转为深蓝
    const g = galaxyMorph.value
    const k = 1 - 0.65 * g
    coveMaterial.color.setRGB(1.9 * k, 1.42 * k, 0.92 * k + 0.3 * g)
    if (coveA.current) coveA.current.intensity = 0.9 * k
    if (coveB.current) coveB.current.intensity = 0.9 * k
  })

  useLayoutEffect(() => {
    const instanced = mesh.current
    if (!instanced) return
    const dummy = new THREE.Object3D()
    panels.forEach(([x, y, z, sx, sy, sz], i) => {
      dummy.position.set(x, y, z)
      dummy.scale.set(sx, sy, sz)
      dummy.updateMatrix()
      instanced.setMatrixAt(i, dummy.matrix)
    })
    instanced.instanceMatrix.needsUpdate = true
  }, [panels])

  const beams = [-2.6, -1.3, 0, 1.3, 2.6]

  return (
    <group>
      {/* 护墙板线框 */}
      <instancedMesh ref={mesh} args={[undefined, m.woodWhite, panels.length]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* 顶角线 */}
      <mesh position={[-HX + 0.03, H - 0.045, 0]} material={m.woodWhite}>
        <boxGeometry args={[0.06, 0.09, HZ * 2]} />
      </mesh>
      <mesh position={[HX - 0.03, H - 0.045, 0]} material={m.woodWhite}>
        <boxGeometry args={[0.06, 0.09, HZ * 2]} />
      </mesh>
      <mesh position={[0, H - 0.045, HZ - 0.03]} material={m.woodWhite}>
        <boxGeometry args={[HX * 2, 0.09, 0.06]} />
      </mesh>
      <mesh position={[0, H - 0.045, -HZ + 0.03]} material={m.woodWhite}>
        <boxGeometry args={[HX * 2, 0.09, 0.06]} />
      </mesh>

      {/* 天花板木质横梁 */}
      {beams.map((z) => (
        <mesh key={z} position={[0, H - 0.085, z]} material={m.woodDark} castShadow receiveShadow>
          <boxGeometry args={[HX * 2, 0.17, 0.2]} />
        </mesh>
      ))}

      {/* 洗墙暗藏灯带：藏在顶角线下方的一条暖光 */}
      <mesh position={[-HX + 0.075, H - 0.1, 0]} material={coveMaterial}>
        <boxGeometry args={[0.012, 0.018, HZ * 2 - 0.3]} />
      </mesh>
      <mesh position={[HX - 0.075, H - 0.1, 0]} material={coveMaterial}>
        <boxGeometry args={[0.012, 0.018, HZ * 2 - 0.3]} />
      </mesh>
      <pointLight ref={coveA} position={[-3.3, 3.0, -1.2]} color="#ffcf9a" intensity={0.9} distance={6} decay={2} />
      <pointLight ref={coveB} position={[3.3, 3.0, 1.9]} color="#ffcf9a" intensity={0.9} distance={6} decay={2} />
    </group>
  )
}

const CURTAIN_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vFold;
  void main() {
    vUv = uv;
    vec3 p = position;
    // 竖向褶皱 + 轻微飘动：越往下摆动越明显
    float fold = sin(uv.x * 16.0 + uSeed + sin(uv.y * 3.0 + uTime * 0.5) * 0.6);
    vFold = fold;
    float sway = sin(uTime * 0.6 + uv.y * 2.2 + uSeed) * 0.035 * (1.0 - uv.y);
    p.z += fold * 0.05 + sway;
    p.x += sway * 0.4;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const CURTAIN_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uDim;
  varying vec2 vUv;
  varying float vFold;
  void main() {
    // 薄纱：褶皱处略亮，边缘更透，带一点月光与极光的朦胧辉光
    float shade = 0.6 + 0.4 * vFold;
    float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    vec3 col = mix(vec3(0.42, 0.5, 0.78), vec3(0.82, 0.87, 1.0), shade);
    float alpha = uOpacity * (0.5 + 0.5 * shade) * edge * smoothstep(0.0, 0.12, vUv.y);
    gl_FragColor = vec4(col * shade * uDim, alpha);
  }
`

/** 落地窗两侧的半透明薄纱窗帘：带竖向褶皱与轻微飘动，月光透过时泛起朦胧辉光 */
export function SheerCurtains() {
  const m = getMaterials()
  const materials = useRef<THREE.ShaderMaterial[]>([])
  const uniforms = useMemo(
    () => [
      { uTime: { value: 0 }, uSeed: { value: 0.0 }, uOpacity: { value: 0.42 }, uDim: { value: 1 } },
      { uTime: { value: 0 }, uSeed: { value: 2.4 }, uOpacity: { value: 0.42 }, uDim: { value: 1 } },
    ],
    [],
  )
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const opacity = 0.42 * (1 - 0.65 * galaxyMorph.value)
    materials.current.forEach((mat) => {
      if (!mat) return
      mat.uniforms.uTime.value = t
      mat.uniforms.uOpacity.value = opacity
      mat.uniforms.uDim.value = 1 - 0.7 * galaxyMorph.value
    })
  })

  const panels: { x: number; index: number }[] = [
    { x: 0.36, index: 0 },
    { x: 3.64, index: 1 },
  ]

  return (
    <group>
      {panels.map(({ x, index }) => (
        <mesh key={x} position={[x, 1.78, -HZ + 0.085]} renderOrder={3}>
          <planeGeometry args={[0.78, 2.5, 24, 20]} />
          <shaderMaterial
            ref={(mat) => {
              if (mat) materials.current[index] = mat
            }}
            vertexShader={CURTAIN_VERT}
            fragmentShader={CURTAIN_FRAG}
            uniforms={uniforms[index]}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      {/* 窗帘杆 */}
      <mesh position={[2, 3.06, -HZ + 0.09]} rotation={[0, 0, Math.PI / 2]} material={m.brass}>
        <cylinderGeometry args={[0.012, 0.012, 3.9, 12]} />
      </mesh>
    </group>
  )
}
