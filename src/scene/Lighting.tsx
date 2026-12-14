import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { rooms, zoneAt, type Zone } from '../data/apartment'
import { moods, useAmbienceStore } from '../store/useAmbienceStore'
import { galaxyMorph } from './galaxyState'
import { arrival, readingLight } from './arrival'
import { useCurtainProgress } from './curtainMotion'

RectAreaLightUniformsLib.init()

const screenColor = new THREE.Color('#a1caff')
const amber = new THREE.Color('#ffddb2')
const ice = new THREE.Color('#72bdff')
const lilac = new THREE.Color('#ca86ff')
const lampColor = new THREE.Color('#ffbd78')
const galaxyColor = new THREE.Color('#6f8cff')

/** 三个房间复用两盏面光源，镜头切换不改变材质程序需要的灯光数量。 */
function DisplayLighting() {
  const left = useRef<THREE.RectAreaLight>(null)
  const right = useRef<THREE.RectAreaLight>(null)
  const active = useRef<Zone | null>(null)
  useFrame(({ camera }, dt) => {
    const a = left.current
    const b = right.current
    if (!a || !b) return
    const zone = zoneAt(camera.position.x, camera.position.z)
    if (active.current !== zone) {
      active.current = zone
      a.intensity = b.intensity = 0
      if (zone === 'second') {
        a.width = b.width = 0.851
        a.height = b.height = 0.423
        a.position.set(-7.40, 1.24, -0.87)
        b.position.set(-5.72, 1.24, -0.87)
        a.rotation.set(0, Math.PI, 0)
        b.rotation.set(0, Math.PI, 0)
        a.color.copy(ice)
        b.color.copy(lilac)
      } else if (zone === 'master') {
        a.width = b.width = 0.24
        a.height = b.height = 0.24
        a.position.set(-8.06, 1.58, -6.94)
        b.position.set(-5.08, 1.58, -6.94)
        a.lookAt(-7.6, 0.62, -6.58)
        b.lookAt(-5.54, 0.62, -6.58)
        a.color.copy(lampColor)
        b.color.copy(lampColor)
      } else if (zone === 'living') {
        a.width = 2.816
        a.height = 1.584
        b.width = 2.62
        b.height = 0.09
        a.position.set(3.83, 1.5, 0.19)
        a.rotation.set(0, Math.PI / 2, 0)
        b.position.set(3.67, 0.17, 0.19)
        b.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
        a.color.copy(screenColor)
        b.color.copy(amber)
      }
    }
    const { tvOn, pcOn, bedsideOn, mood } = useAmbienceStore.getState()
    const fade = 1 - THREE.MathUtils.smoothstep(galaxyMorph.value, 0, 0.55)
    let first = 0, second = 0
    if (zone === 'master' && bedsideOn) first = second = 19 * moods[mood].light
    if (zone === 'second' && pcOn) first = second = 2.1
    if (zone === 'living') {
      first = tvOn ? arrival.lounge * 0.64 : 0
      second = arrival.lounge * 2.3 * moods[mood].light
    }
    a.intensity = THREE.MathUtils.damp(a.intensity, fade * first, 8, dt)
    b.intensity = THREE.MathUtils.damp(b.intensity, fade * second, 8, dt)
  })
  return <>
    <rectAreaLight ref={left} intensity={0} />
    <rectAreaLight ref={right} intensity={0} />
  </>
}

/** 按所在房间平滑调整顶光，五个侧室共用一个动态光源。 */
export function Lighting() {
  const curtains = useCurtainProgress()
  const tableBeam = useRef<THREE.SpotLight>(null)
  const tableTarget = useMemo(() => new THREE.Object3D(), [])
  const lampDim = useAmbienceStore((s) => s.lampDim)
  const ambient = useRef<THREE.AmbientLight>(null)
  const hemisphere = useRef<THREE.HemisphereLight>(null)
  const moon = useRef<THREE.DirectionalLight>(null)
  const door = useRef<THREE.PointLight>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const shadowZone = useRef('')
  const ceiling = useRef<THREE.PointLight>(null)
  const factor = useRef(1)
  const warmAmbient = useMemo(() => new THREE.Color('#dfe6ff'), [])
  const dreamAmbient = useMemo(() => new THREE.Color('#5a7cff'), [])
  const warmSky = useMemo(() => new THREE.Color('#8fa8e8'), [])
  const dreamSky = useMemo(() => new THREE.Color('#5a7cff'), [])

  useFrame((state, delta) => {
    const k = 1 - Math.exp(-2.4 * Math.min(delta, 0.05))
    const { mood: name, floorLampOn } = useAmbienceStore.getState()
    const mood = moods[name]
    factor.current += ((lampDim && !mood.dim ? 0.6 : 1) * mood.light - factor.current) * k
    const f = factor.current
    // 星河态：室内光在雾幕升起前先暗下去，避免高光穿过雾
    const g = galaxyMorph.value
    const { x, z } = state.camera.position
    const zone = zoneAt(x, z)
    const cove = 0.24 + 0.76 * arrival.cove
    const roomLight = 1 - THREE.MathUtils.smoothstep(g, 0.08, 0.67)
    if (ceiling.current) {
      const [xmin,xmax,zmin,zmax] = rooms[zone].rect
      const warm = ceiling.current
      const wing = zone !== 'living' && zone !== 'garden'
      const follow = 1 - Math.exp(-6 * delta)
      warm.color.lerp(zone === 'second' ? screenColor : amber, follow)
      warm.position.x += ((xmin+xmax)/2-warm.position.x)*follow
      warm.position.z += ((zmin+zmax)/2-warm.position.z)*follow
      warm.intensity += ((zone === 'second' ? 5.8 : wing ? 12 : zone === 'garden' ? 2.3 : 4.15 * cove)*f*(1-g)-warm.intensity)*follow
    }
    if (ambient.current) {
      ambient.current.intensity = THREE.MathUtils.lerp(0.43 * (0.25 + 0.75 * f), 0.004, g)
      ambient.current.color.lerpColors(warmAmbient, dreamAmbient, g)
    }
    if (hemisphere.current) {
      hemisphere.current.intensity = THREE.MathUtils.lerp(0.48 * (0.4 + 0.6 * f), 0.004, g)
      hemisphere.current.color.lerpColors(warmSky, dreamSky, g)
    }
    if (moon.current) {
      const moonlight = zone === 'living' ? 2.4 * (1 - 0.64 * curtains.current) : 2.4
      moon.current.intensity = THREE.MathUtils.damp(moon.current.intensity, THREE.MathUtils.lerp(moonlight, 0.012, g), 8, delta)
      if (shadowZone.current !== zone && g < 0.71) {
        moon.current.shadow.needsUpdate = true
        shadowZone.current = zone
      }
    }
    if (door.current) door.current.intensity = THREE.MathUtils.lerp(2.2 * f, 0.01, g)
    // 落地灯熄灭后再借同一光源补星河蓝光，避免灯光数量变化引起着色器重编译。
    const lampPower = floorLampOn ? (name === 'reading' ? 1.2 : name === 'dinner' ? 0.65 : 1) : 0
    readingLight.power = THREE.MathUtils.damp(readingLight.power, arrival.lounge * lampPower * roomLight, 7, delta)
    if (lamp.current) {
      const sky = g >= 0.72
      if (sky) lamp.current.position.set(0, 2.7, 0.2)
      else lamp.current.position.set(1.87, 1.55, -1.81)
      lamp.current.color.copy(sky ? galaxyColor : lampColor)
      lamp.current.distance = sky ? 10 : 2.65
      lamp.current.intensity = sky ? 3.2 * THREE.MathUtils.smoothstep(g, 0.75, 1) : readingLight.power * 1.6
    }
    if (tableBeam.current) {
      const target = zone === 'living' ? 9.8 * f * arrival.lounge * roomLight : 0
      tableBeam.current.intensity = THREE.MathUtils.damp(tableBeam.current.intensity, target, 6, delta)
    }
    state.scene.environmentIntensity = THREE.MathUtils.lerp(0.48 * f, 0, THREE.MathUtils.smoothstep(g, 0, 0.75))
  })

  return (
    <>
      <DisplayLighting />
      <pointLight ref={ceiling} position={[0,2.86,-1]} color="#ffdfb9" intensity={5.7} distance={7} />
      <ambientLight ref={ambient} intensity={0.43} color="#dfe6ff" />
      <hemisphereLight ref={hemisphere} args={['#8fa8e8', '#1a1210', 0.12]} />

      {/* 窗外清冷月蓝光：穿过木格窗在地板上拉出真实的窗格光影 */}
      <directionalLight
        ref={moon}
        castShadow
        position={[3.4, 4.7, -11]}
        intensity={2.4}
        color="#9db8ff"
        shadow-autoUpdate={false}
        shadow-needsUpdate
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0008}
        shadow-normalBias={0.05}
        shadow-radius={3}
      >
        <orthographicCamera attach="shadow-camera" args={[-11, 11, 8, -8, 1, 34]} />
      </directionalLight>

      <pointLight ref={lamp} position={[1.87, 1.55, -1.81]} color="#ffbd78" intensity={0} distance={2.65} decay={2} />
      {/* 沙发上方的轨道灯，固定灯位只烘一次阴影。 */}
      <primitive object={tableTarget} position={[2.53, 0.4, -0.16]} />
      <spotLight ref={tableBeam} target={tableTarget} position={[2.21, 3.28, 0.27]}
        intensity={0} color="#ffdfa9" angle={0.68} penumbra={0.82} distance={4.9}
        castShadow shadow-autoUpdate={false} shadow-needsUpdate shadow-mapSize={[1024,1024]}
        shadow-camera-near={0.15} shadow-bias={-0.00045} shadow-normalBias={0.008} shadow-radius={3} />

      {/* 门内暖光：从门缝溢向门廊 */}
      <pointLight ref={door} position={[0.15, 1.7, 2.7]} color="#ffb974" intensity={2.2} distance={5} decay={2} />

      {/* 程序化环境反射（不依赖任何外部 HDR 文件），强度很低，只负责金属与玻璃的高光 */}
      <Environment resolution={256} frames={1} environmentIntensity={0.22}>
        <color attach="background" args={['#05060c']} />
        <Lightformer form="rect" intensity={1.6} color="#ffcf9a" position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#8fa8ff" position={[2, 1.7, -5]} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={1.55} color="#c4d3ff" position={[4,1.54,0.18]} rotation-y={-Math.PI/2} scale={[2.82,1.58,1]} />
        <Lightformer form="rect" intensity={3.2} color="#ffdda1" position={[0.5,2.96,3.2]} scale={[4.5,0.14,1]} />
        <Lightformer form="rect" intensity={2.4} color="#fff2df" position={[-2.1,2.85,-1.3]} rotation-x={Math.PI/2} scale={[0.12,3.7,1]} />
        <Lightformer form="rect" intensity={1} color="#ffe2bd" position={[-4, 2.2, 0]} rotation-y={Math.PI / 2} scale={[4, 1.6, 1]} />
      </Environment>
    </>
  )
}
