import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { galaxyMorph } from './galaxyState'

// 让出正前方的银道。行星只沿各自的一小段轨道漂移，卫星始终绕母星运行。
const SUN_POS = new THREE.Vector3(89, 23, 48)
const EARTH_POS = new THREE.Vector3(46, -12, 7)
const SATURN_OFFSET = new THREE.Vector3(-72, 13, -18).sub(SUN_POS)
const JUPITER_OFFSET = new THREE.Vector3(55, 7, -16).sub(SUN_POS)
const MARS_OFFSET = new THREE.Vector3(13, 14, 75).sub(SUN_POS)
const NEPTUNE_OFFSET = new THREE.Vector3(-50, -9, 62).sub(SUN_POS)
const _orbit = new THREE.Vector3()
const _moon = new THREE.Vector3()
const _world = new THREE.Vector3()

const NOISE = /* glsl */ `
  float hash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }
  float fbm4(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.02 + vec3(1.7, 9.2, 2.8);
      a *= 0.5;
    }
    return v;
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = p * 2.02 + vec3(1.7, 9.2, 2.8);
      a *= 0.5;
    }
    return v;
  }
  float fbm6(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 6; i++) {
      v += a * vnoise(p);
      p = p * 2.02 + vec3(1.7, 9.2, 2.8);
      a *= 0.5;
    }
    return v;
  }
`

const BODY_VERT = /* glsl */ `
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vObj = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const EARTH_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLightDir;
  uniform float uTime;
  uniform float uFade;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 p = normalize(vObj);
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uLightDir);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndl = dot(N, L);
    vec3 q = vec3(fbm6(p * 2.8), fbm6(p * 2.8 + 5.1), fbm6(p * 2.8 - 3.4));
    float h = fbm6(p * 3.4 + q * 0.55) + 0.08 * fbm4(p * 14.0);
    float land = smoothstep(0.495, 0.518, h);
    float iceCap = smoothstep(0.86, 0.94, abs(p.y));
    vec3 ocean = mix(vec3(0.015, 0.07, 0.24), vec3(0.04, 0.28, 0.56), smoothstep(0.42, 0.495, h));
    float relief = fbm4(p * 18.0);
    vec3 landCol = mix(vec3(0.09, 0.27, 0.14), vec3(0.48, 0.39, 0.24), smoothstep(0.42, 0.7, relief));
    landCol *= 0.86 + 0.22 * fbm4(p * 18.0 + 3.0);
    landCol = mix(landCol, vec3(0.90, 0.93, 0.97), smoothstep(0.72, 0.84, h));
    vec3 albedo = mix(ocean, landCol, land);
    albedo = mix(albedo, vec3(0.93, 0.96, 0.99), iceCap);
    float cloud = smoothstep(0.58, 0.82, fbm6(p * 5.2 + q * 0.9 + vec3(uTime * 0.006, 0.0, 0.0)));
    albedo = mix(albedo, vec3(0.94, 0.97, 1.0), cloud * 0.42);
    float twilight = exp(-pow(abs(ndl + 0.01) * 16.0, 2.0));
    float spec = pow(max(dot(reflect(-L, N), V), 0.0), 48.0) * (1.0 - land) * (1.0 - cloud) * 0.4;
    float nightMask = 1.0 - smoothstep(-0.2, -0.05, ndl);
    vec3 cell = floor(p * 52.0);
    vec3 f = fract(p * 52.0) - 0.5;
    float cityCluster = smoothstep(0.52, 0.78, fbm4(p * 6.5));
    float citySpark = smoothstep(0.86, 0.98, hash3(cell)) * (1.0 - smoothstep(0.02, 0.16, length(f)));
    vec3 cityLight = vec3(1.0, 0.76, 0.36) * land * (1.0 - iceCap) * (1.0 - cloud) * nightMask * cityCluster * citySpark * 1.15;
    float ndv = max(dot(N, V), 0.0);
    vec3 color = albedo * max(ndl, 0.0) * pow(ndv, 0.25) + albedo * vec3(0.015, 0.03, 0.06) + cityLight;
    color += vec3(0.85, 0.36, 0.14) * twilight * 0.18;
    color += vec3(1.0, 0.97, 0.92) * spec * max(ndl, 0.0);
    color += vec3(0.14, 0.54, 1.0) * pow(1.0 - ndv, 6.2) * smoothstep(-0.18, 0.45, ndl) * 0.60;
    gl_FragColor = vec4(color * 0.52, uFade);
  }
`

const HALO_VERT = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vWorldNormal;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 center = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vWorld = world.xyz;
    vWorldNormal = normalize(world.xyz - center);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const HALO_FRAG = /* glsl */ `
  uniform vec3 uLightDir;
  uniform vec3 uHaloColor;
  uniform float uIntensity;
  uniform float uFade;
  varying vec3 vWorld;
  varying vec3 vWorldNormal;
  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float edge = clamp(dot(-N, V), 0.0, 1.0);
    float glow = pow(edge, 3.2);
    float sunSide = 0.15 + 0.85 * smoothstep(-0.35, 0.55, dot(N, normalize(uLightDir)));
    float a = glow * sunSide * uIntensity * 0.55 * uFade;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uHaloColor, a);
  }
`

const SUN_FRAG =
  NOISE +
  /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 p = normalize(vObj);
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float n1 = fbm(p * 4.8 + vec3(0.0, uTime * 0.05, 0.0));
    float n2 = fbm(p * 9.0 + vec3(uTime * 0.02, 0.4, 0.0));
    float gran = 0.78 + 0.22 * n1 + 0.1 * n2;
    float limb = pow(max(dot(N, V), 0.0), 0.45);
    float edge = 1.0 - limb;
    vec3 col = mix(vec3(1.0, 0.98, 0.92) * 1.45, vec3(1.0, 0.78, 0.38), smoothstep(0.2, 0.85, edge));
    gl_FragColor = vec4(col * 0.58 * gran * (0.62 + 0.38 * limb), uFade);
  }
`

const CORONA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    vec2 uv = vUv - 0.5;
    float r = length(uv) * 2.0;
    float core = exp(-r * 7.5) * 1.1;
    float halo = exp(-r * 2.8) * 0.24;
    float cross = exp(-abs(uv.y) * 48.0) * exp(-abs(uv.x) * 5.0) + exp(-abs(uv.x) * 48.0) * exp(-abs(uv.y) * 5.0);
    float falloff = 1.0 - smoothstep(0.28, 0.95, r);
    float a = (core + halo + cross * 0.35) * falloff * falloff * uFade;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(1.0, 0.97, 0.9), vec3(1.0, 0.78, 0.42), smoothstep(0.05, 0.55, r));
    gl_FragColor = vec4(col * 0.58, a);
  }
`

const RING_VERT = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vLocal;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vLocal = position.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const MOON_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLightDir;
  uniform float uFade;
  varying vec3 vObj;
  varying vec3 vNormal;
  void main() {
    vec3 p = normalize(vObj);
    float maria = smoothstep(0.4, 0.66, fbm(p * 2.1));
    vec3 albedo = mix(vec3(0.76, 0.75, 0.72), vec3(0.36, 0.38, 0.41), maria);
    float mid = fbm(p * 4.4);
    float hi = fbm(p * 10.0);
    vec3 N = normalize(normalize(vNormal) + p * ((mid - 0.5) * 0.16 + (hi - 0.5) * 0.04));
    float lit = smoothstep(-0.02, 0.14, dot(N, normalize(uLightDir)));
    vec3 color = mix(vec3(0.014, 0.024, 0.042), albedo, lit);
    gl_FragColor = vec4(color * 0.52, uFade);
  }
`

const SATURN_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLightDir;
  uniform float uFade;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 p = normalize(vObj);
    vec3 q = vec3(fbm(p * 2.6), fbm(p * 2.6 + 2.2), fbm(p * 2.6 - 1.6));
    float y = p.y + 0.018 * fbm(vec3(p.x * 2.0, p.y * 12.0, p.z * 2.0) + q * 0.4);
    float silk = fbm(vec3(p.x * 1.5, y * 20.0, p.z * 1.5) + q);
    vec3 cream = vec3(0.94, 0.88, 0.76);
    vec3 camel = vec3(0.84, 0.75, 0.62);
    vec3 bluegray = vec3(0.72, 0.78, 0.84);
    vec3 albedo = mix(camel, cream, smoothstep(0.38, 0.72, silk));
    albedo = mix(albedo, bluegray, smoothstep(0.58, 0.84, fbm(p * 7.0 + q)) * 0.28);
    albedo = mix(albedo, vec3(0.58, 0.66, 0.76), smoothstep(0.84, 0.95, abs(p.y)));
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndl = dot(N, normalize(uLightDir));
    float ndv = max(dot(N, V), 0.0);
    vec3 color = albedo * max(ndl, 0.0) * pow(ndv, 0.25) + albedo * vec3(0.04, 0.035, 0.03);
    color += vec3(0.95, 0.82, 0.58) * pow(1.0 - ndv, 5.4) * smoothstep(-0.18, 0.55, ndl) * 0.16;
    gl_FragColor = vec4(color * 0.52, uFade);
  }
`

const JUPITER_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLightDir;
  uniform float uFade;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 p = normalize(vObj);
    vec3 q = vec3(fbm(p * 2.4), fbm(p * 2.4 + 3.1), fbm(p * 2.4 - 1.8));
    float y = p.y + 0.035 * fbm(vec3(p.x * 2.2, p.y * 16.0, p.z * 2.2) + q * 0.55);
    float silk = fbm(vec3(atan(p.z, p.x) * 1.6, y * 26.0, 0.5) + q);
    vec3 cream = vec3(0.94, 0.88, 0.78);
    vec3 clay = vec3(0.74, 0.46, 0.30);
    vec3 ochre = vec3(0.84, 0.66, 0.44);
    vec3 brown = vec3(0.48, 0.36, 0.28);
    vec3 albedo = mix(clay, cream, smoothstep(0.36, 0.7, silk));
    albedo = mix(albedo, ochre, smoothstep(0.45, 0.78, fbm(vec3(p.x * 3.0, y * 18.0, p.z * 3.0))) * 0.4);
    albedo = mix(albedo, brown, smoothstep(0.62, 0.86, fbm(p * 8.0 + q)) * 0.22);
    float lon = atan(p.z, p.x);
    float lat = asin(clamp(p.y, -1.0, 1.0));
    float d = length(vec2((lon - 0.6) * 2.2, (lat + 0.34) * 4.5));
    float spot = 1.0 - smoothstep(0.1, 0.42, d);
    float curl = fbm(vec3(lon * 6.0, lat * 8.0, 1.0));
    albedo = mix(albedo, vec3(0.78, 0.28, 0.17), spot * (0.65 + 0.35 * curl));
    albedo = mix(albedo, vec3(0.95, 0.90, 0.82), (1.0 - smoothstep(0.28, 0.4, d)) * smoothstep(0.12, 0.26, d));
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndl = dot(N, normalize(uLightDir));
    float ndv = max(dot(N, V), 0.0);
    vec3 color = albedo * max(ndl, 0.0) * pow(ndv, 0.25) + albedo * vec3(0.045, 0.03, 0.02);
    color += vec3(0.95, 0.72, 0.42) * pow(1.0 - ndv, 5.4) * smoothstep(-0.18, 0.55, ndl) * 0.14;
    gl_FragColor = vec4(color * 0.52, uFade);
  }
`

const MARS_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLightDir;
  uniform float uFade;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 p = normalize(vObj);
    vec3 q = vec3(fbm(p * 2.4), fbm(p * 2.4 + 1.7), fbm(p * 2.4 - 2.2));
    float n = fbm(p * 3.2 + q * 0.4);
    vec3 albedo = mix(vec3(0.76, 0.34, 0.18), vec3(0.30, 0.14, 0.09), smoothstep(0.4, 0.72, n));
    albedo *= 0.86 + 0.18 * fbm(p * 8.0 + q);
    float cap = smoothstep(0.84 + 0.04 * fbm(p * 6.0), 0.93, abs(p.y));
    albedo = mix(albedo, vec3(0.94, 0.92, 0.90), cap);
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndl = dot(N, normalize(uLightDir));
    float ndv = max(dot(N, V), 0.0);
    vec3 color = albedo * max(ndl, 0.0) * pow(ndv, 0.25) + albedo * vec3(0.05, 0.02, 0.015);
    color += vec3(0.92, 0.56, 0.38) * pow(1.0 - ndv, 5.4) * smoothstep(-0.18, 0.55, ndl) * 0.14;
    gl_FragColor = vec4(color * 0.52, uFade);
  }
`

const NEPTUNE_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLightDir;
  uniform float uFade;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 p = normalize(vObj);
    vec3 q = vec3(fbm(p * 2.1), fbm(p * 2.1 + 2.8), fbm(p * 2.1 - 1.6));
    float n = fbm(vec3(p.x * 3.5, p.y * 8.0, p.z * 3.5) + q * 0.6);
    vec3 albedo = mix(vec3(0.06, 0.15, 0.44), vec3(0.13, 0.32, 0.68), smoothstep(0.36, 0.7, n));
    float cirrus = smoothstep(0.86, 0.96, fbm(vec3(p.x * 2.6, p.y * 14.0, p.z * 2.6)));
    albedo = mix(albedo, vec3(0.72, 0.86, 1.0), cirrus * 0.08);
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndl = dot(N, normalize(uLightDir));
    float ndv = max(dot(N, V), 0.0);
    vec3 color = albedo * max(ndl, 0.0) * pow(ndv, 0.25) + albedo * vec3(0.02, 0.04, 0.08);
    color += vec3(0.26, 0.64, 1.0) * pow(1.0 - ndv, 5.4) * smoothstep(-0.18, 0.55, ndl) * 0.14;
    gl_FragColor = vec4(color * 0.52, uFade);
  }
`

const SATURN_RING_FRAG = /* glsl */ `
  uniform vec3 uLightDir;
  uniform vec3 uPlanetCenter;
  uniform float uFade;
  varying vec3 vWorld;
  varying vec2 vLocal;
  void main() {
    float r = length(vLocal);
    float ang = atan(vLocal.y, vLocal.x);
    float rNorm = clamp((r - 2.8) / 2.7, 0.0, 1.0);
    float feather = smoothstep(0.0, 0.06, rNorm) * (1.0 - smoothstep(0.90, 1.0, rNorm));
    float grain = 0.72 + 0.12 * sin(rNorm * 55.0) + 0.08 * sin(rNorm * 160.0) + 0.05 * sin(rNorm * 380.0);
    grain += 0.2 * (0.5 + 0.5 * sin(rNorm * 40.0 + ang * 3.0));
    float alpha = mix(0.16, 0.5, smoothstep(0.08, 0.45, rNorm)) * grain * feather;
    vec3 ivory = vec3(0.92, 0.87, 0.78);
    vec3 ice = vec3(0.76, 0.82, 0.90);
    vec3 col = mix(ivory, ice, 0.5 + 0.5 * sin(rNorm * 28.0));
    if (rNorm > 0.60 && rNorm < 0.66) alpha = 0.03;
    alpha = min(alpha, 0.56);
    vec3 L = normalize(uLightDir);
    vec3 oc = vWorld - uPlanetCenter;
    float along = dot(oc, L);
    float perp = length(oc - L * along);
    float shadow = step(along, 0.0) * (1.0 - smoothstep(1.91, 2.08, perp));
    col *= mix(1.0, 0.12, shadow);
    gl_FragColor = vec4(col * 0.52, alpha * uFade);
  }
`

const MOONLET_FRAG = /* glsl */ `
  uniform vec3 uLightDir;
  uniform vec3 uColor;
  uniform float uFade;
  varying vec3 vNormal;
  void main() {
    float ndl = dot(normalize(vNormal), normalize(uLightDir));
    float day = smoothstep(-0.05, 0.18, ndl);
    gl_FragColor = vec4(mix(uColor * 0.05, uColor, day) * 0.58, uFade);
  }
`

const BILLBOARD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

function orbitAboutSun(out: THREE.Vector3, offset: THREE.Vector3, angle: number) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  out.set(SUN_POS.x + offset.x * c + offset.z * s, SUN_POS.y + offset.y, SUN_POS.z - offset.x * s + offset.z * c)
}

function aimLight(target: THREE.Vector3, body: THREE.Vector3) {
  target.subVectors(SUN_POS, body).normalize()
}

function lightUniform() {
  return { value: new THREE.Vector3(1, 0, 0) }
}

/** 侧后方的太阳系，转身时才会看到。 */
export function CosmicWonders() {
  const root = useRef<THREE.Group>(null)
  const earthSpin = useRef<THREE.Group>(null)
  const saturnRoot = useRef<THREE.Group>(null)
  const saturnSpin = useRef<THREE.Group>(null)
  const jupiterRoot = useRef<THREE.Group>(null)
  const jupiterSpin = useRef<THREE.Group>(null)
  const marsRoot = useRef<THREE.Group>(null)
  const marsSpin = useRef<THREE.Group>(null)
  const neptuneRoot = useRef<THREE.Group>(null)
  const neptuneSpin = useRef<THREE.Group>(null)
  const moonMesh = useRef<THREE.Group>(null)
  const moonHaloMat = useRef<THREE.ShaderMaterial>(null)
  const ioMesh = useRef<THREE.Mesh>(null)
  const europaMesh = useRef<THREE.Mesh>(null)
  const corona = useRef<THREE.Mesh>(null)
  const earthMat = useRef<THREE.ShaderMaterial>(null)
  const earthAtmoMat = useRef<THREE.ShaderMaterial>(null)
  const sunMat = useRef<THREE.ShaderMaterial>(null)
  const coronaMat = useRef<THREE.ShaderMaterial>(null)
  const moonMat = useRef<THREE.ShaderMaterial>(null)
  const saturnMat = useRef<THREE.ShaderMaterial>(null)
  const saturnAtmoMat = useRef<THREE.ShaderMaterial>(null)
  const saturnRingMat = useRef<THREE.ShaderMaterial>(null)
  const jupiterMat = useRef<THREE.ShaderMaterial>(null)
  const jupiterAtmoMat = useRef<THREE.ShaderMaterial>(null)
  const marsMat = useRef<THREE.ShaderMaterial>(null)
  const marsAtmoMat = useRef<THREE.ShaderMaterial>(null)
  const neptuneMat = useRef<THREE.ShaderMaterial>(null)
  const neptuneAtmoMat = useRef<THREE.ShaderMaterial>(null)
  const ioMat = useRef<THREE.ShaderMaterial>(null)
  const europaMat = useRef<THREE.ShaderMaterial>(null)

  const earthUniforms = useMemo(() => ({ uLightDir: lightUniform(), uTime: { value: 0 }, uFade: { value: 0 } }), [])
  const earthAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uHaloColor: { value: new THREE.Color(0.18, 0.58, 1) }, uIntensity: { value: 0.82 }, uFade: { value: 0 } }), [])
  const sunUniforms = useMemo(() => ({ uTime: { value: 0 }, uFade: { value: 0 } }), [])
  const coronaUniforms = useMemo(() => ({ uTime: { value: 0 }, uFade: { value: 0 } }), [])
  const moonUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const moonHaloUniforms = useMemo(() => ({ uLightDir: lightUniform(), uHaloColor: { value: new THREE.Color(0.76, 0.84, 0.98) }, uIntensity: { value: 0.38 }, uFade: { value: 0 } }), [])
  const saturnUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const saturnAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uHaloColor: { value: new THREE.Color(0.95, 0.82, 0.58) }, uIntensity: { value: 0.62 }, uFade: { value: 0 } }), [])
  const saturnRingUniforms = useMemo(() => ({ uLightDir: lightUniform(), uPlanetCenter: { value: new THREE.Vector3() }, uFade: { value: 0 } }), [])
  const jupiterUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const jupiterAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uHaloColor: { value: new THREE.Color(0.92, 0.66, 0.42) }, uIntensity: { value: 0.58 }, uFade: { value: 0 } }), [])
  const marsUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const marsAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uHaloColor: { value: new THREE.Color(0.95, 0.48, 0.32) }, uIntensity: { value: 0.55 }, uFade: { value: 0 } }), [])
  const neptuneUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const neptuneAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uHaloColor: { value: new THREE.Color(0.26, 0.62, 1) }, uIntensity: { value: 0.72 }, uFade: { value: 0 } }), [])
  const ioUniforms = useMemo(() => ({ uLightDir: lightUniform(), uColor: { value: new THREE.Color('#e6cc7a') }, uFade: { value: 0 } }), [])
  const europaUniforms = useMemo(() => ({ uLightDir: lightUniform(), uColor: { value: new THREE.Color('#d8e6f2') }, uFade: { value: 0 } }), [])

  useFrame(({ clock, camera }, delta) => {
    const fade = THREE.MathUtils.smoothstep(galaxyMorph.value, 0.75, 1)
    if (root.current) root.current.visible = fade > 0.002
    if (fade <= 0.002) return
    const time = clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const opaque = fade > 0.99

    const paint = (mat: THREE.ShaderMaterial | null, body: THREE.Vector3) => {
      if (!mat) return
      aimLight(mat.uniforms.uLightDir.value as THREE.Vector3, body)
      mat.uniforms.uFade.value = fade
      if (mat.uniforms.uTime) mat.uniforms.uTime.value = time
      mat.transparent = !opaque
      mat.depthWrite = true
    }

    if (earthSpin.current) earthSpin.current.rotation.y += dt * 0.005
    paint(earthMat.current, EARTH_POS)
    if (earthAtmoMat.current) {
      aimLight(earthAtmoMat.current.uniforms.uLightDir.value as THREE.Vector3, EARTH_POS)
      earthAtmoMat.current.uniforms.uFade.value = fade
    }

    if (sunMat.current) {
      sunMat.current.uniforms.uTime.value = time
      sunMat.current.uniforms.uFade.value = fade
      sunMat.current.transparent = !opaque
      sunMat.current.depthWrite = true
    }
    if (corona.current) corona.current.lookAt(camera.position)
    if (coronaMat.current) {
      coronaMat.current.uniforms.uTime.value = time
      coronaMat.current.uniforms.uFade.value = fade
    }

    const moonAngle = -1.25 + time * 0.025
    _moon.set(8 * Math.sin(moonAngle), 2 * Math.cos(moonAngle), -7.75 * Math.cos(moonAngle)).add(EARTH_POS)
    if (moonMesh.current) {
      moonMesh.current.position.copy(_moon)
      moonMesh.current.rotation.y = moonAngle + Math.PI
    }
    paint(moonMat.current, _moon)
    if (moonHaloMat.current) {
      aimLight(moonHaloMat.current.uniforms.uLightDir.value as THREE.Vector3, _moon)
      moonHaloMat.current.uniforms.uFade.value = fade
    }

    const stepPlanet = (
      root: THREE.Group | null,
      spin: THREE.Group | null,
      offset: THREE.Vector3,
      orbitSpeed: number,
      spinSpeed: number,
      body: THREE.ShaderMaterial | null,
      atmo: THREE.ShaderMaterial | null,
      ring: THREE.ShaderMaterial | null,
    ) => {
      // 限定观测到的公转角在 ±0.04 弧度，久留也不会有星体漂到鹊桥前。
      orbitAboutSun(_orbit, offset, 0.04 * Math.sin(time * orbitSpeed))
      if (root) root.position.copy(_orbit)
      if (spin) spin.rotation.y += dt * spinSpeed
      paint(body, _orbit)
      if (atmo) {
        aimLight(atmo.uniforms.uLightDir.value as THREE.Vector3, _orbit)
        atmo.uniforms.uFade.value = fade
      }
      if (ring) {
        aimLight(ring.uniforms.uLightDir.value as THREE.Vector3, _orbit)
        ;(ring.uniforms.uPlanetCenter.value as THREE.Vector3).copy(_orbit)
        ring.uniforms.uFade.value = fade
      }
    }
    stepPlanet(saturnRoot.current, saturnSpin.current, SATURN_OFFSET, 0.018, 0.026, saturnMat.current, saturnAtmoMat.current, saturnRingMat.current)
    stepPlanet(jupiterRoot.current, jupiterSpin.current, JUPITER_OFFSET, 0.014, 0.045, jupiterMat.current, jupiterAtmoMat.current, null)
    stepPlanet(marsRoot.current, marsSpin.current, MARS_OFFSET, 0.024, 0.020, marsMat.current, marsAtmoMat.current, null)
    stepPlanet(neptuneRoot.current, neptuneSpin.current, NEPTUNE_OFFSET, 0.012, 0.032, neptuneMat.current, neptuneAtmoMat.current, null)

    const placeMoon = (mesh: THREE.Mesh | null, mat: THREE.ShaderMaterial | null, radius: number, tilt: number, speed: number) => {
      if (!mesh || !jupiterRoot.current) return
      const angle = time * speed
      const c = Math.cos(angle) * radius
      const s = Math.sin(angle) * radius
      mesh.position.set(c, s * Math.sin(tilt), s * Math.cos(tilt))
      _world.addVectors(jupiterRoot.current.position, mesh.position)
      paint(mat, _world)
    }
    placeMoon(ioMesh.current, ioMat.current, 4.2, 0.08, 0.14)
    placeMoon(europaMesh.current, europaMat.current, 5.4, -0.06, 0.09)
  })

  return (
    <group ref={root} visible={false}>
      <group position={EARTH_POS} rotation={[0.75, 0.55, 0.42]}>
        <group ref={earthSpin}>
          <mesh renderOrder={2} raycast={() => null}>
            <sphereGeometry args={[3.1, 64, 48]} />
            <shaderMaterial ref={earthMat} vertexShader={BODY_VERT} fragmentShader={EARTH_FRAG} uniforms={earthUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh renderOrder={3} raycast={() => null}>
            <sphereGeometry args={[3.1 * 1.14, 48, 36]} />
            <shaderMaterial ref={earthAtmoMat} vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} uniforms={earthAtmoUniforms} transparent depthTest depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        </group>
      </group>

      <mesh position={SUN_POS} renderOrder={2} raycast={() => null}>
        <sphereGeometry args={[1.15, 40, 32]} />
        <shaderMaterial ref={sunMat} vertexShader={BODY_VERT} fragmentShader={SUN_FRAG} uniforms={sunUniforms} transparent depthTest depthWrite fog={false} />
      </mesh>
      <mesh ref={corona} position={SUN_POS} renderOrder={3} raycast={() => null}>
        <planeGeometry args={[15, 15]} />
        <shaderMaterial ref={coronaMat} vertexShader={BILLBOARD_VERT} fragmentShader={CORONA_FRAG} uniforms={coronaUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </mesh>

      <group ref={moonMesh}>
        <mesh renderOrder={2} raycast={() => null}>
          <sphereGeometry args={[0.82, 36, 24]} />
          <shaderMaterial ref={moonMat} vertexShader={BODY_VERT} fragmentShader={MOON_FRAG} uniforms={moonUniforms} transparent depthTest depthWrite fog={false} />
        </mesh>
        <mesh renderOrder={3} raycast={() => null}>
          <sphereGeometry args={[0.82 * 1.22, 36, 24]} />
          <shaderMaterial ref={moonHaloMat} vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} uniforms={moonHaloUniforms} transparent depthTest depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      </group>

      <group ref={saturnRoot}>
        <group ref={saturnSpin} rotation={[0.82, 0.16, -0.44]}>
          <mesh renderOrder={2} raycast={() => null}>
            <sphereGeometry args={[2, 48, 36]} />
            <shaderMaterial ref={saturnMat} vertexShader={BODY_VERT} fragmentShader={SATURN_FRAG} uniforms={saturnUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh renderOrder={3} raycast={() => null}>
            <sphereGeometry args={[2 * 1.24, 48, 36]} />
            <shaderMaterial ref={saturnAtmoMat} vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} uniforms={saturnAtmoUniforms} transparent depthTest depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={3} raycast={() => null}>
            <ringGeometry args={[2.8, 5.5, 128]} />
            <shaderMaterial ref={saturnRingMat} vertexShader={RING_VERT} fragmentShader={SATURN_RING_FRAG} uniforms={saturnRingUniforms} transparent depthWrite={false} side={THREE.DoubleSide} fog={false} />
          </mesh>
        </group>
      </group>

      <group ref={jupiterRoot}>
        <group ref={jupiterSpin} rotation={[0.06, 0, 0.05]}>
          <mesh renderOrder={2} raycast={() => null}>
            <sphereGeometry args={[2.5, 48, 36]} />
            <shaderMaterial ref={jupiterMat} vertexShader={BODY_VERT} fragmentShader={JUPITER_FRAG} uniforms={jupiterUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh renderOrder={3} raycast={() => null}>
            <sphereGeometry args={[2.5 * 1.2, 48, 36]} />
            <shaderMaterial ref={jupiterAtmoMat} vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} uniforms={jupiterAtmoUniforms} transparent depthTest depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        </group>
        <mesh ref={ioMesh} renderOrder={2} raycast={() => null}>
          <sphereGeometry args={[0.14, 16, 12]} />
          <shaderMaterial ref={ioMat} vertexShader={BODY_VERT} fragmentShader={MOONLET_FRAG} uniforms={ioUniforms} transparent depthTest depthWrite fog={false} />
        </mesh>
        <mesh ref={europaMesh} renderOrder={2} raycast={() => null}>
          <sphereGeometry args={[0.11, 16, 12]} />
          <shaderMaterial ref={europaMat} vertexShader={BODY_VERT} fragmentShader={MOONLET_FRAG} uniforms={europaUniforms} transparent depthTest depthWrite fog={false} />
        </mesh>
      </group>

      <group ref={marsRoot}>
        <group ref={marsSpin} rotation={[0.18, 0, 0.44]}>
          <mesh renderOrder={2} raycast={() => null}>
            <sphereGeometry args={[1.4, 40, 32]} />
            <shaderMaterial ref={marsMat} vertexShader={BODY_VERT} fragmentShader={MARS_FRAG} uniforms={marsUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh renderOrder={3} raycast={() => null}>
            <sphereGeometry args={[1.4 * 1.22, 40, 32]} />
            <shaderMaterial ref={marsAtmoMat} vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} uniforms={marsAtmoUniforms} transparent depthTest depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        </group>
      </group>

      <group ref={neptuneRoot}>
        <group ref={neptuneSpin} rotation={[0.22, 0, -0.49]}>
          <mesh renderOrder={2} raycast={() => null}>
            <sphereGeometry args={[1.9, 40, 32]} />
            <shaderMaterial ref={neptuneMat} vertexShader={BODY_VERT} fragmentShader={NEPTUNE_FRAG} uniforms={neptuneUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh renderOrder={3} raycast={() => null}>
            <sphereGeometry args={[1.9 * 1.26, 40, 32]} />
            <shaderMaterial ref={neptuneAtmoMat} vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} uniforms={neptuneAtmoUniforms} transparent depthTest depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
