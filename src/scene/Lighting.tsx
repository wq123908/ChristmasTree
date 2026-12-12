import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { useAmbienceStore } from '../store/useAmbienceStore'
import { galaxyMorph } from './galaxyState'

/**
 * 电影级暗调光影（Chiaroscuro）：
 * 环境光压到极低，只留几处戏剧性的暖光池 —— 壁炉的橘红摇曳光（带软阴影）、
 * 书桌台灯的锥形阅读光斑、圣诞树内嵌的三层暖琥珀点光，以及窗外斜射入室的清冷月蓝光。
 * 台灯切到「浪漫微醺暗光」时，暖光与补光进一步收暗。
 */
export function Lighting() {
  const lampDim = useAmbienceStore((s) => s.lampDim)
  const ambient = useRef<THREE.AmbientLight>(null)
  const hemisphere = useRef<THREE.HemisphereLight>(null)
  const moon = useRef<THREE.DirectionalLight>(null)
  const door = useRef<THREE.PointLight>(null)
  const dream = useRef<THREE.PointLight>(null)
  const factor = useRef(1)
  const warmAmbient = useMemo(() => new THREE.Color('#dfe6ff'), [])
  const dreamAmbient = useMemo(() => new THREE.Color('#5a7cff'), [])
  const warmSky = useMemo(() => new THREE.Color('#8fa8e8'), [])
  const dreamSky = useMemo(() => new THREE.Color('#5a7cff'), [])

  useFrame((state, delta) => {
    const k = 1 - Math.exp(-2.4 * Math.min(delta, 0.05))
    factor.current += ((lampDim ? 0.4 : 1) - factor.current) * k
    const f = factor.current
    // 星河态：室内光在雾幕升起前先暗下去，避免高光穿过雾
    const g = galaxyMorph.value
    if (ambient.current) {
      ambient.current.intensity = THREE.MathUtils.lerp(0.06 * (0.5 + 0.5 * f), 0.004, g)
      ambient.current.color.lerpColors(warmAmbient, dreamAmbient, g)
    }
    if (hemisphere.current) {
      hemisphere.current.intensity = THREE.MathUtils.lerp(0.12 * (0.5 + 0.5 * f), 0.004, g)
      hemisphere.current.color.lerpColors(warmSky, dreamSky, g)
    }
    if (moon.current) moon.current.intensity = THREE.MathUtils.lerp(2.4, 0.012, g)
    if (door.current) door.current.intensity = THREE.MathUtils.lerp(2.2 * f, 0.01, g)
    // 房间还在时梦境蓝光保持关闭，藏起之后再补星河填充光
    if (dream.current) dream.current.intensity = 3.2 * THREE.MathUtils.smoothstep(g, 0.75, 1)
    state.scene.environmentIntensity = THREE.MathUtils.lerp(0.22, 0, THREE.MathUtils.smoothstep(g, 0, 0.75))
  })

  return (
    <>
      <ambientLight ref={ambient} intensity={0.06} color="#dfe6ff" />
      <hemisphereLight ref={hemisphere} args={['#8fa8e8', '#1a1210', 0.12]} />

      {/* 窗外清冷月蓝光：穿过木格窗在地板上拉出真实的窗格光影 */}
      <directionalLight
        ref={moon}
        castShadow
        position={[3.4, 6.2, -11]}
        intensity={2.4}
        color="#9db8ff"
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0008}
        shadow-normalBias={0.05}
        shadow-radius={3}
      >
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 8, -8, 1, 34]} />
      </directionalLight>

      {/* 星河态的深蓝梦境补光 */}
      <pointLight ref={dream} position={[0, 2.7, 0.2]} color="#6f8cff" intensity={0} distance={10} decay={2} />

      {/* 门内暖光：从门缝溢向门廊 */}
      <pointLight ref={door} position={[0.15, 1.7, 2.7]} color="#ffb974" intensity={2.2} distance={5} decay={2} />

      {/* 程序化环境反射（不依赖任何外部 HDR 文件），强度很低，只负责金属与玻璃的高光 */}
      <Environment resolution={256} frames={1} environmentIntensity={0.22}>
        <color attach="background" args={['#05060c']} />
        <Lightformer form="rect" intensity={1.6} color="#ffcf9a" position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#8fa8ff" position={[2, 1.7, -5]} scale={[4, 3, 1]} />
        <Lightformer form="ring" intensity={3} color="#ff8a3c" position={[4, 0.6, -0.2]} rotation-y={-Math.PI / 2} scale={1.4} />
        <Lightformer form="rect" intensity={1} color="#ffe2bd" position={[-4, 2.2, 0]} rotation-y={Math.PI / 2} scale={[4, 1.6, 1]} />
      </Environment>
    </>
  )
}
