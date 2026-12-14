import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SPOTS } from '../../data/spots'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useSceneStore } from '../../store/useSceneStore'
import { InteractiveSpot } from '../InteractiveSpot'
import { deskCenter, deskView, fanMounts, impeller } from './gamingMotion'
import { tile, type Gear } from './gamingGear'
import { winterLake } from './gamingSurfaces'
import { Souvenir } from '../voyages/Souvenir'

function monitorPair() {
  const material = new THREE.ShaderMaterial({
    uniforms: { lake: {value: winterLake()}, power: {value: 0}, time: {value: 0} },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 eye;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.);
        eye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 eye;
      uniform sampler2D lake;
      uniform float time, power;
      void main() {
        vec2 p = vUv;
        float water = 1. - smoothstep(.0,.24,p.y);
        p.x += .0018 * water * sin(215. * p.y + time * 1.7 + 4. * p.x);
        vec3 image = texture2D(lake, p).rgb;
        vec3 view = normalize(eye);
        float window = smoothstep(.37,.48,-view.x) * (1.-smoothstep(.49,.78,-view.x));
        vec3 glass = vec3(.004,.006,.012) + vec3(.022,.036,.057) * (window + 1. - abs(view.z));
        float glimmer = 1. + .09 * sin(time * 1.4 + p.x * 20.) * smoothstep(.5,.95,image.b);
        gl_FragColor = vec4(glass + image * (1.63 * power * glimmer),1.);
      }`,
  })
  return {
    material,
    panels: [-1,1].map((side,i) => {
      const [x,y,z] = deskCenter(side)
      const position: [number,number,number] = [x,y+0.478,z+0.002]
      return { position, geometry: tile(new THREE.PlaneGeometry(0.851, 0.423),i,2) }
    }),
  }
}

function approachDesk(side: number) {
  const { position, lookAt } = deskView(side)
  useSceneStore.getState().flyTo(side < 0 ? 'leftDesk' : 'rightDesk', position, lookAt)
}

export function GamingDisplays({ lights }: {lights: Gear['g']}) {
  const group = useRef<THREE.Group>(null)
  const rotors = useRef<THREE.InstancedMesh>(null)
  const screen = useMemo(monitorPair, [])
  const blades = useMemo(impeller, [])
  const mounts = useMemo(fanMounts, [])
  const rotation = useMemo(() => new THREE.Matrix4(), [])
  const power = useRef(0)
  const turn = useRef(0)
  const toggle = useAmbienceStore((s) => s.togglePC)
  const select = useMemo(() => ({ onSelect: toggle }), [toggle])
  const wasVisible = useRef(false)
  useFrame(({clock}, dt) => {
    const fans = rotors.current
    if (!fans || !group.current?.parent?.visible) {
      wasVisible.current = false
      return
    }
    const goal = Number(useAmbienceStore.getState().pcOn)
    const previous = power.current
    const p = wasVisible.current ? THREE.MathUtils.damp(previous, goal, goal ? 5 : 3.8, dt) : goal
    if (wasVisible.current && !goal && previous === 0) return
    wasVisible.current = true
    power.current = Math.abs(goal - p) < 0.001 ? goal : p
    const level = power.current
    const u = screen.material.uniforms
    u.power.value = THREE.MathUtils.smoothstep(level, 0.17, 0.98)
    u.time.value = clock.elapsedTime
    lights.ice.color.setRGB(0.26,1.9,3.7).multiplyScalar(0.018 + 0.982 * level)
    lights.iris.color.setRGB(2,0.61,3.6).multiplyScalar(0.018 + 0.982 * level)
    lights.snow.color.setRGB(2.8,2.49,2.22).multiplyScalar(0.023 + 0.977 * level)
    lights.blue.opacity = lights.violet.opacity = level * 0.6
    // 低帧率下限制单步转角，避免九片扇叶产生倒转错觉。
    turn.current = (turn.current + Math.min(0.27, dt * 7.6) * level) % (2*Math.PI)
    mounts.forEach((base, i) => {
      rotation.makeRotationZ(turn.current + 1.17 * i).premultiply(base)
      fans.setMatrixAt(i, rotation)
    })
    fans.instanceMatrix.needsUpdate = true
  })
  return <group ref={group}>
    <instancedMesh args={[blades, undefined, mounts.length]} ref={rotors} frustumCulled={false}>
      <meshStandardMaterial color="#9096aa" metalness={0.46} roughness={0.36} side={THREE.DoubleSide} />
    </instancedMesh>
    <InteractiveSpot spot={SPOTS.pc} onTrigger={toggle} firefly={false}>
      {screen.panels.map(({ geometry, position }) =>
        <mesh key={geometry.uuid} geometry={geometry} position={position} material={screen.material} userData={select} />)}
      {screen.panels.map(({ position: [x,y,z] }, i) =>
        <group key={i} position={[x+(i ? -.235 : .235), y+.26, z-.023]} scale={.10} rotation-y={i ? 0 : Math.PI}>
          <Souvenir kind="clouds" mate={i === 1} />
        </group>)}
    </InteractiveSpot>
    <InteractiveSpot spot={SPOTS.gamingSeat} onTrigger={() => approachDesk(-1)} firefly={false}>
      {[-1,1].map((side) =>
        <group key={side} position={[-6.56 + side * 1.46, 0.87, 0.44]} rotation-y={side * 0.86}
          userData={{ onSelect: () => approachDesk(side) }}>
          <mesh position={[0, 0.035, 0.236]} rotation-x={0.20}>
            <boxGeometry args={[0.5, 0.86, 0.15]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} transparent opacity={0} />
          </mesh>
          <mesh position-y={-0.36}>
            <boxGeometry args={[0.55, 0.14, 0.53]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} transparent opacity={0} />
          </mesh>
        </group>)}
    </InteractiveSpot>
  </group>
}
