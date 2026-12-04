import { Bloom, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'

/**
 * 电影后期管线：N8AO 环境光遮蔽（墙角、桌脚、沙发底、礼物盒接触面的自然阴影）
 * → 低半径高阈值 Bloom（只让灯珠、炉火、烛光、星芒发光）→ 暗角 → ACES 色调映射 → 极轻微胶片颗粒。
 */
export function Effects() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO aoRadius={0.7} distanceFalloff={1} intensity={2.4} quality="medium" halfRes depthAwareUpsampling color="#05060c" />
      <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1} luminanceSmoothing={0.12} radius={0.55} />
      <Vignette eskil={false} offset={0.18} darkness={0.74} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Noise blendFunction={BlendFunction.OVERLAY} opacity={0.025} />
    </EffectComposer>
  )
}
