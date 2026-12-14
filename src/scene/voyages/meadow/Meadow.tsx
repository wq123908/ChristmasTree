import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BackSide, DoubleSide, type Group, type ShaderMaterial } from 'three'
import { trip } from '../trip'
import { valleyGeometry } from './valley'
import { starVertex, starFragment, lanternVertex, lanternFragment, fireflyVertex, fireflyFragment } from './lanterns'
import { skyVertex, skyFragment, valleyVertex, valleyFragment, petalVertex, petalFragment, butterflyVertex, butterflyFragment, mistVertex, mistFragment } from './light'

/** 画布后的晚夏。每次抵达重置风和花瓣，所有植株共用几何与动画参数。 */
export function Meadow({ active }: { active: boolean }) {
  const g = valleyGeometry()
  const root = useRef<Group>(null)
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uPulse: { value: -100 }, uHeart: { value: -100 }, uPixels: { value: 890 },
    uPoint: { value: trip.point }, uCenter: { value: trip.center },
    uRight: { value: trip.right }, uUp: { value: trip.up },
  }), [])
  useEffect(() => () => {
    for (const geometry of Object.values(g)) geometry.dispose()
  }, [g])
  useFrame(({ gl, size }) => {
    if (!active || !root.current) return
    for (const obj of root.current.children) {
      if (!('material' in obj)) continue
      const u = (obj.material as ShaderMaterial).uniforms
      u.uTime.value = trip.time
      u.uPulse.value = trip.pulse
      u.uHeart.value = trip.heart
      u.uPixels.value = gl.getPixelRatio()*size.height
    }
  })

  return (
    <group ref={root}>
      <mesh frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[174,48,32]} />
        <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment}
          uniforms={uniforms} side={BackSide} depthWrite={false} />
      </mesh>
      <mesh geometry={g.ground}>
        <shaderMaterial vertexShader={valleyVertex} fragmentShader={valleyFragment} uniforms={uniforms}
          defines={{ TERRAIN: 1 }} />
      </mesh>
      <mesh geometry={g.branches}>
        <shaderMaterial vertexShader={valleyVertex} fragmentShader={valleyFragment} uniforms={uniforms}
          side={DoubleSide} defines={{ WOOD: 1 }} />
      </mesh>
      <mesh geometry={g.stalks} frustumCulled={false}>
        <shaderMaterial vertexShader={valleyVertex} fragmentShader={valleyFragment} uniforms={uniforms}
          side={DoubleSide} defines={{ GRASS: 1 }} />
      </mesh>
      <mesh geometry={g.flowers} frustumCulled={false}>
        <shaderMaterial vertexShader={valleyVertex} fragmentShader={valleyFragment} uniforms={uniforms}
          side={DoubleSide} defines={{ FLOWER: 1 }} />
      </mesh>
      <points geometry={g.field}>
        <shaderMaterial vertexShader={petalVertex} fragmentShader={petalFragment} uniforms={uniforms}
          defines={{ DISTANT: 1 }} transparent blending={AdditiveBlending} depthWrite={false} />
      </points>
      <points geometry={g.crown}>
        <shaderMaterial vertexShader={petalVertex} fragmentShader={petalFragment} uniforms={uniforms}
          defines={{ CROWN: 1 }} />
      </points>
      <points geometry={g.petals} frustumCulled={false}>
        <shaderMaterial vertexShader={petalVertex} fragmentShader={petalFragment} uniforms={uniforms}
          transparent depthWrite={false} />
      </points>
      <mesh geometry={g.butterflies} frustumCulled={false}>
        <shaderMaterial vertexShader={butterflyVertex} fragmentShader={butterflyFragment} uniforms={uniforms} side={DoubleSide} />
      </mesh>
      <points geometry={g.stars} frustumCulled={false}>
        <shaderMaterial vertexShader={starVertex} fragmentShader={starFragment} uniforms={uniforms}
          transparent blending={AdditiveBlending} depthWrite={false} />
      </points>
      <mesh geometry={g.paper} frustumCulled={false}>
        <shaderMaterial vertexShader={lanternVertex} fragmentShader={lanternFragment} uniforms={uniforms} side={DoubleSide} />
      </mesh>
      <mesh geometry={g.halo} frustumCulled={false}>
        <shaderMaterial vertexShader={lanternVertex} fragmentShader={lanternFragment} uniforms={uniforms}
          defines={{ HALO: 1 }} transparent blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <points geometry={g.lights} frustumCulled={false}>
        <shaderMaterial vertexShader={fireflyVertex} fragmentShader={fireflyFragment} uniforms={uniforms}
          transparent blending={AdditiveBlending} depthWrite={false} />
      </points>
      <mesh geometry={g.mist} frustumCulled={false}>
        <shaderMaterial vertexShader={mistVertex} fragmentShader={mistFragment} uniforms={uniforms}
          transparent blending={AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  )
}
