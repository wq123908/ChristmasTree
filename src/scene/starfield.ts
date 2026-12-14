import * as THREE from 'three'

/** 银道面以初始注视方向为中心，向左上方倾斜。远景与树散开的星尘共用这组坐标。 */
const center = new THREE.Vector3(0.02, 0.07, -1).normalize()
const horizontal = new THREE.Vector3(0, 1, 0).cross(center).normalize()
const band = horizontal.applyAxisAngle(center, THREE.MathUtils.degToRad(48))
const pole = new THREE.Vector3().crossVectors(center, band)
export const galacticFrame = { center, band, pole }

export function onStarfield(out: THREE.Vector3, lon: number, lat: number, radius: number) {
  const r = radius * Math.cos(lat)
  out.copy(center).multiplyScalar(r * Math.cos(lon))
    .addScaledVector(band, r * Math.sin(lon))
    .addScaledVector(pole, radius * Math.sin(lat))
  out.y += 1.6
}

/** xy 是平滑后的指针 NDC，z 是作用强度。与变形进度一样，由 Galaxy 每帧更新。 */
export const dustPointer = new THREE.Vector3()

/** 投影后计算与指尖的距离，让近处和几十米外的星尘在同一圈内响应。 */
export const DUST_RIPPLE = /* glsl */ `
  uniform vec3 uPointer;
  float ripple(inout vec4 clip, float strength) {
    if (clip.w <= 0.0 || strength * uPointer.z < 0.001) return 0.0;
    float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
    vec2 scale = vec2(aspect, 1.0);
    vec2 delta = (clip.xy / clip.w - uPointer.xy) * scale;
    float radius = 0.23 * min(1.0, sqrt(aspect));
    float d = length(delta) / radius;
    float push = strength * uPointer.z * exp(-d * d * 2.6);
    clip.xy += delta * push * 1.45 / scale * clip.w;
    return push;
  }
`
