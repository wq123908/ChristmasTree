import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { useAmbienceStore } from '../store/useAmbienceStore'
import { type EffectComposer as Composer, BlendFunction, SMAAPreset, ToneMappingMode, type BloomEffect, type VignetteEffect } from 'postprocessing'
import { galaxyMorph } from './galaxyState'
import { useSceneStore } from '../store/useSceneStore'
import { isDestination } from '../data/voyages'
import { VoyageLens } from './voyages/lens'

const HOME_BLOOM = 0.39
const GALAXY_BLOOM = 0.72
const HOME_VIGNETTE = 0.42
const GALAXY_VIGNETTE = 0.36
const HOME_VIGNETTE_OFFSET = 0.32
const GALAXY_VIGNETTE_OFFSET = 0.46
const HOME_AO = 1.48

type AoPass = {
  enabled: boolean
  configuration: { intensity: number }
}

/**
 * 电影后期。
 * N8AO 需要可采样的深度纹理，和 EffectComposer 的 MSAA 冲突，所以多重采样保持 0，
 * 边缘交给链尾的 SMAA。
 * 居家态：克制的接触阴影、高阈值辉光、不压死四角的暗角。
 * 天幕完全遮住房间后跳过屏幕空间遮蔽，星空本身不依赖深度遮蔽。
 */
export function Effects() {
  const pass = useRef<Composer>(null!)
  const quality = useAmbienceStore((s) => s.quality)
  const dpr = useThree((s) => s.viewport.dpr)
  const size = useThree((s) => s.size)
  useEffect(() => {
    pass.current?.setSize(size.width,size.height)
  },[size.width,size.height,dpr])
  const bloom = useRef<BloomEffect>(null)
  const vignette = useRef<VignetteEffect>(null)
  const ao = useRef<AoPass>(null)
  const lens = useMemo(() => new VoyageLens(), [])
  useEffect(() => () => lens.dispose(), [lens])

  useFrame(() => {
    const { phase } = useSceneStore.getState()
    const g = isDestination(phase) ? 1 : galaxyMorph.value
    lens.aperture.value = quality === 'smooth' ? 0 :
      phase === 'meadow' ? 2.4 : phase === 'tide' ? .65 : phase === 'clouds' ? 1.25 : 0
    const aoFade = Math.min(1, g / 0.78)
    if (bloom.current) {
      const light = phase === 'meadow' ? .54 : phase === 'tide' ? .61 : GALAXY_BLOOM
      bloom.current.intensity = HOME_BLOOM + (light - HOME_BLOOM) * g
    }
    if (vignette.current) {
      vignette.current.darkness = HOME_VIGNETTE + (GALAXY_VIGNETTE - HOME_VIGNETTE) * g
      vignette.current.offset = HOME_VIGNETTE_OFFSET + (GALAXY_VIGNETTE_OFFSET - HOME_VIGNETTE_OFFSET) * g
    }
    if (ao.current) {
      ao.current.configuration.intensity = HOME_AO * (1 - aoFade)
      ao.current.enabled = g < 0.78
    }
  })

  return (
    <EffectComposer ref={pass} multisampling={0} enableNormalPass={false}>
      <N8AO
        ref={ao}
        aoRadius={0.34}
        distanceFalloff={1}
        intensity={HOME_AO}
        quality={quality === 'fine' ? 'high' : quality === 'smooth' ? 'low' : 'medium'}
        halfRes
        depthAwareUpsampling
        color="#1a140f"
      />
      <primitive object={lens} />
      <Bloom
        ref={bloom}
        mipmapBlur
        intensity={HOME_BLOOM}
        luminanceThreshold={0.98}
        luminanceSmoothing={0.18}
        radius={0.55}
      />
      <Vignette ref={vignette} eskil={false} offset={HOME_VIGNETTE_OFFSET} darkness={HOME_VIGNETTE} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Noise blendFunction={BlendFunction.OVERLAY} opacity={0.008} />
      <SMAA preset={SMAAPreset.HIGH} />
    </EffectComposer>
  )
}
