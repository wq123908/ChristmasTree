import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

type StringLightsProps = {
  /** 电线经过的控制点 */
  points: [number, number, number][]
  count?: number
  bulbSize?: number
  /** 灯泡基色（HDR，会被 Bloom 拾取） */
  color?: [number, number, number]
  twinkle?: boolean
}

/** 暖光串灯：沿曲线拉一根细电线，并挂上一串会呼吸闪烁的小灯珠 */
export function StringLights({
  points,
  count = 24,
  bulbSize = 0.018,
  color = [1.0, 0.8, 0.5],
  twinkle = true,
}: StringLightsProps) {
  const bulbs = useRef<THREE.InstancedMesh>(null)
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), [])

  const { curve, wire, seeds } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    const wire = new THREE.TubeGeometry(curve, count * 3, 0.004, 5, false)
    const seeds = Array.from({ length: count }, (_, i) => ({
      speed: 0.7 + ((i * 37) % 17) / 17,
      phase: i * 1.7,
    }))
    return { curve, wire, seeds }
  }, [points, count])

  useLayoutEffect(() => {
    const mesh = bulbs.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const p = curve.getPointAt(i / (count - 1))
      dummy.position.set(p.x, p.y - bulbSize * 1.1, p.z)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, c.setRGB(color[0] * 2.4, color[1] * 2.4, color[2] * 2.4))
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [curve, count, bulbSize, color])

  const scratch = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }) => {
    if (!twinkle || !bulbs.current) return
    const t = clock.getElapsedTime()
    for (let i = 0; i < count; i++) {
      const k = 0.6 + 0.4 * Math.sin(t * seeds[i].speed + seeds[i].phase)
      bulbs.current.setColorAt(i, scratch.setRGB(color[0] * 2.5 * k, color[1] * 2.5 * k, color[2] * 2.5 * k))
    }
    bulbs.current.instanceColor!.needsUpdate = true
  })

  return (
    <group>
      <mesh geometry={wire}>
        <meshStandardMaterial color="#3b2c22" roughness={0.8} />
      </mesh>
      <instancedMesh ref={bulbs} args={[undefined, material, count]}>
        <sphereGeometry args={[bulbSize, 8, 8]} />
      </instancedMesh>
    </group>
  )
}
