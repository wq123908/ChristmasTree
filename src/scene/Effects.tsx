import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, SMAAPreset, ToneMappingMode, type BloomEffect, type VignetteEffect } from 'postprocessing'
import { galaxyMorph } from './galaxyState'

const HOME_BLOOM = 0.55
const GALAXY_BLOOM = 0.72
const HOME_VIGNETTE = 0.58
const GALAXY_VIGNETTE = 0.36
const HOME_VIGNETTE_OFFSET = 0.32
const GALAXY_VIGNETTE_OFFSET = 0.46
const HOME_AO = 1.25

type AoPass = {
  enabled: boolean
  configuration: { intensity: number }
}

/**
 * 电影后期。
 * N8AO 需要可采样的深度纹理，和 EffectComposer 的 MSAA 冲突，所以多重采样保持 0，
 * 边缘交给链尾的 SMAA。
 * 居家态：克制的接触阴影、高阈值辉光、不压死四角的暗角。
 * 星河态：暗角放开、辉光略抬；房间藏起后关掉 N8AO。
 */
export function Effects() {
  const bloom = useRef<BloomEffect>(null)
  const vignette = useRef<VignetteEffect>(null)
  const ao = useRef<AoPass>(null)

  useFrame(() => {
    const g = galaxyMorph.value
    const roomHidden = g > 0.78
    const aoFade = Math.min(1, g / 0.78)
    if (bloom.current) bloom.current.intensity = HOME_BLOOM + (GALAXY_BLOOM - HOME_BLOOM) * g
    if (vignette.current) {
      vignette.current.darkness = HOME_VIGNETTE + (GALAXY_VIGNETTE - HOME_VIGNETTE) * g
      vignette.current.offset = HOME_VIGNETTE_OFFSET + (GALAXY_VIGNETTE_OFFSET - HOME_VIGNETTE_OFFSET) * g
    }
    if (ao.current) {
      ao.current.enabled = !roomHidden
      ao.current.configuration.intensity = HOME_AO * (1 - aoFade)
    }
  })

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO
        ref={ao}
        aoRadius={0.48}
        distanceFalloff={1}
        intensity={HOME_AO}
        quality="medium"
        halfRes
        depthAwareUpsampling
        color="#1a140f"
      />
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
      <Noise blendFunction={BlendFunction.OVERLAY} opacity={0.018} />
      <SMAA preset={SMAAPreset.HIGH} />
    </EffectComposer>
  )
}
