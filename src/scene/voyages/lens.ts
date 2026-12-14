import { BlendFunction, Effect, EffectAttribute } from 'postprocessing'
import { Uniform } from 'three'

// 与辉光合并到同一遍后期。仅对焦平面前的近景做散焦，天上的星点和远景保留原始分辨率。
const lensShader = /* glsl */ `
  uniform float aperture;
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    outputColor = inputColor;
    if (aperture <= 0.0) return;
    float distanceToLens = -getViewZ(readDepth(uv));
    float defocus = clamp(aperture * (1.0 / max(.2, distanceToLens) - 1.0 / 6.0), 0., 1.);
    float radius = min(5.0, defocus * .0048 * resolution.y);
    if (radius < .38) return;
    vec3 sum = inputColor.rgb;
    vec2 axis = vec2(1., 0.);
    for (int i=0; i<16; ++i) {
      // 按黄金角在光圈内取样，近处的花蕊和海沫会散成微小的光斑。
      axis = mat2(-.73737, .67549, -.67549, -.73737) * axis;
      vec2 offset = axis * sqrt((float(i)+.5)/16.) * radius * texelSize;
      sum += texture2D(inputBuffer, uv + offset).rgb;
    }
    outputColor.rgb = mix(inputColor.rgb, sum / 17., smoothstep(.38, 1.3, radius));
  }
`

export class VoyageLens extends Effect {
  readonly aperture: Uniform<number>

  constructor() {
    const aperture = new Uniform(0)
    super('VoyageLens', lensShader, {
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.SRC,
      uniforms: new Map([['aperture', aperture]]),
    })
    this.aperture = aperture
  }
}
