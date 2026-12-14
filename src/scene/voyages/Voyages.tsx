import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { isDestination, type Destination } from '../../data/voyages'
import { destinationFor, useInteractionStore } from '../../store/useInteractionStore'
import { useSceneStore } from '../../store/useSceneStore'
import { Wetland } from '../wetland/Wetland'
import { Clouds } from './clouds/Clouds'
import { Meadow } from './meadow/Meadow'
import { Tide } from './tide/Tide'
import { opening } from './opening'

const landscapes = { wetland: Wetland, clouds: Clouds, meadow: Meadow, tide: Tide }

function Landscape({ destination, active }: { destination: Destination; active: boolean }) {
  const stage = useRef<T.Scene>(null)
  const gl = useThree((s) => s.gl)
  const World = landscapes[destination]

  // 阅读卡片时就把风景准备好。复用同一画布，合上卡片不会重新创建 WebGL 上下文。
  useEffect(() => {
    const scene = stage.current
    if (!scene || active) return
    const shot = opening(destination)
    const camera = new T.PerspectiveCamera(shot.fov, 16/9, .08, 220)
    camera.position.copy(shot.position)
    camera.rotation.set(shot.pitch, shot.yaw, 0, 'YXZ')
    let disposed = false
    void gl.compileAsync(scene, camera).then(() => {
      if (disposed || isDestination(useSceneStore.getState().phase)) return
      const buffer = new T.WebGLRenderTarget(64, 36, { type: T.HalfFloatType })
      const previous = gl.getRenderTarget()
      try {
        gl.setRenderTarget(buffer)
        gl.render(scene, camera)
      } finally {
        gl.setRenderTarget(previous)
        buffer.dispose()
      }
    }).catch(() => { /* 第一次显示时仍可按需编译。 */ })
    return () => { disposed = true }
  }, [gl, destination, active])

  return (
    <group visible={active}>
      <scene ref={stage}>
        <World active={active} />
      </scene>
    </group>
  )
}

export function Voyages() {
  const phase = useSceneStore((s) => s.phase)
  const galaxy = useSceneStore((s) => s.isGalaxyMode)
  const preview = useInteractionStore((s) => destinationFor(s.modal))
  const active = isDestination(phase)
  const next = active ? phase : preview
  // 一次只加载一处景观，离开后释放其材质和渲染目标。
  if (!next || galaxy || (!active && phase !== 'explore')) return null
  return <Landscape key={next} destination={next} active={active} />
}
