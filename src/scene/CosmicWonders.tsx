import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng } from '../textures/canvasKit'
import { galaxyMorph } from './galaxyState'

const SUN_POS = new THREE.Vector3(40, 18, -94)
const _light = new THREE.Vector3()
const _orbit = new THREE.Vector3()
const _moon = new THREE.Vector3()
const _world = new THREE.Vector3()
const _constUp = new THREE.Vector3(0, 1, 0)

const SATURN_OFFSET = new THREE.Vector3(-27 - 40, 11.5 - 18, -58 - -94)
const JUPITER_OFFSET = new THREE.Vector3(56 - 40, 10 - 18, -12 - -94)
const MARS_OFFSET = new THREE.Vector3(28 - 40, 11 - 18, 56 - -94)
const NEPTUNE_OFFSET = new THREE.Vector3(-46 - 40, 14 - 18, 38 - -94)

const P0 = new THREE.Vector3(-7.0, 14.5, -62)
const P1 = new THREE.Vector3(0.6, 15.6, -59.5)
const P2 = new THREE.Vector3(8.0, 8.2, -62)
const _bez = new THREE.Vector3()
const _tan = new THREE.Vector3()
const _side = new THREE.Vector3()
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()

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

const ATMO_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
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
    vec3 q = vec3(fbm(p * 2.2), fbm(p * 2.2 + 4.3), fbm(p * 2.2 - 2.7));
    float h = fbm(p * 2.4 + q * 0.45);
    float land = smoothstep(0.49, 0.54, h);
    float iceCap = smoothstep(0.80, 0.9, abs(p.y));
    vec3 ocean = mix(vec3(0.015, 0.065, 0.20), vec3(0.04, 0.20, 0.44), smoothstep(0.30, 0.49, h));
    vec3 forest = vec3(0.08, 0.21, 0.14);
    vec3 plateau = vec3(0.36, 0.30, 0.20);
    float relief = fbm(p * 4.5 + q);
    vec3 landCol = mix(forest, plateau, smoothstep(0.48, 0.74, relief));
    landCol *= 0.82 + 0.28 * fbm(p * 9.0);
    vec3 albedo = mix(ocean, landCol, land);
    albedo = mix(albedo, vec3(0.90, 0.94, 0.97), iceCap);
    float cloud = smoothstep(0.52, 0.78, fbm(p * 4.2 + q * 0.8 + vec3(uTime * 0.006, 0.0, 0.0)));
    albedo = mix(albedo, vec3(0.93, 0.95, 0.98), cloud * 0.62);
    float twilight = exp(-pow((ndl + 0.02) * 9.0, 2.0));
    float spec = pow(max(dot(reflect(-L, N), V), 0.0), 36.0) * (1.0 - land) * 0.28;
    float nightMask = smoothstep(-0.06, -0.22, ndl);
    vec3 cell = floor(p * 46.0);
    vec3 f = fract(p * 46.0) - 0.5;
    float cityCluster = smoothstep(0.55, 0.8, fbm(p * 7.0));
    float citySpark = smoothstep(0.84, 0.97, hash3(cell)) * smoothstep(0.2, 0.02, length(f));
    vec3 cityLight = vec3(1.0, 0.76, 0.36) * land * (1.0 - iceCap) * (1.0 - cloud) * nightMask * cityCluster * citySpark * 1.15;
    float ndv = max(dot(N, V), 0.0);
    vec3 color = albedo * max(ndl, 0.0) * pow(ndv, 0.25) + albedo * vec3(0.02, 0.035, 0.07) + cityLight;
    color += vec3(0.82, 0.34, 0.14) * twilight * 0.24;
    color += vec3(1.0, 0.97, 0.92) * spec * max(ndl, 0.0);
    color += vec3(0.12, 0.48, 0.98) * pow(1.0 - ndv, 4.8) * smoothstep(-0.25, 0.45, ndl) * 0.65;
    gl_FragColor = vec4(color, uFade);
  }
`

const EARTH_ATMO_FRAG = /* glsl */ `
  uniform vec3 uLightDir;
  uniform float uFade;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float facing = pow(clamp(dot(-N, V), 0.0, 1.0), 4.5);
    float sunSide = smoothstep(-0.18, 0.55, dot(N, normalize(uLightDir)));
    float a = facing * 0.28 * sunSide * uFade;
    gl_FragColor = vec4(vec3(0.10, 0.46, 0.98), a);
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
    gl_FragColor = vec4(col * gran * (0.62 + 0.38 * limb), uFade);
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
    float a = (core + halo + cross * 0.35) * smoothstep(0.92, 0.35, r) * uFade;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(1.0, 0.97, 0.9), vec3(1.0, 0.78, 0.42), smoothstep(0.05, 0.55, r));
    gl_FragColor = vec4(col, a);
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
    gl_FragColor = vec4(color, uFade);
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
    color += vec3(0.95, 0.82, 0.58) * pow(1.0 - ndv, 4.2) * smoothstep(-0.18, 0.55, ndl) * 0.45;
    gl_FragColor = vec4(color, uFade);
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
    float spot = smoothstep(0.42, 0.1, d);
    float curl = fbm(vec3(lon * 6.0, lat * 8.0, 1.0));
    albedo = mix(albedo, vec3(0.78, 0.28, 0.17), spot * (0.65 + 0.35 * curl));
    albedo = mix(albedo, vec3(0.95, 0.90, 0.82), smoothstep(0.4, 0.28, d) * smoothstep(0.12, 0.26, d));
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndl = dot(N, normalize(uLightDir));
    float ndv = max(dot(N, V), 0.0);
    vec3 color = albedo * max(ndl, 0.0) * pow(ndv, 0.25) + albedo * vec3(0.045, 0.03, 0.02);
    color += vec3(0.95, 0.72, 0.42) * pow(1.0 - ndv, 4.2) * smoothstep(-0.18, 0.55, ndl) * 0.45;
    gl_FragColor = vec4(color, uFade);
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
    color += vec3(0.92, 0.56, 0.38) * pow(1.0 - ndv, 4.2) * smoothstep(-0.18, 0.55, ndl) * 0.4;
    gl_FragColor = vec4(color, uFade);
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
    float y = p.y + 0.012 * fbm(vec3(p.x * 2.2, p.y * 10.0, p.z * 2.2));
    float bands = 0.5 + 0.5 * sin(y * 11.0);
    vec3 albedo = mix(vec3(0.07, 0.16, 0.48), vec3(0.14, 0.34, 0.74), smoothstep(0.38, 0.68, bands));
    float cirrus = smoothstep(0.8, 0.92, fbm(vec3(p.x * 2.4, p.y * 18.0, p.z * 2.4)));
    albedo = mix(albedo, vec3(0.78, 0.9, 1.0), cirrus * 0.22);
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndl = dot(N, normalize(uLightDir));
    float ndv = max(dot(N, V), 0.0);
    vec3 color = albedo * max(ndl, 0.0) * pow(ndv, 0.25) + albedo * vec3(0.02, 0.04, 0.08);
    color += vec3(0.26, 0.64, 1.0) * pow(1.0 - ndv, 4.2) * smoothstep(-0.18, 0.55, ndl) * 0.4;
    gl_FragColor = vec4(color, uFade);
  }
`

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uLightDir;
  uniform vec3 uColor;
  uniform float uPower;
  uniform float uFade;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float facing = pow(clamp(dot(-N, V), 0.0, 1.0), 4.5);
    float sunSide = smoothstep(-0.18, 0.55, dot(N, normalize(uLightDir)));
    float a = facing * 0.35 * sunSide * uFade;
    gl_FragColor = vec4(uColor, a);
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
    float rNorm = clamp((r - 6.4) / 6.4, 0.0, 1.0);
    float feather = smoothstep(0.0, 0.06, rNorm) * smoothstep(1.0, 0.90, rNorm);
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
    float shadow = step(along, 0.0) * (1.0 - smoothstep(4.45, 4.72, perp));
    col *= mix(1.0, 0.12, shadow);
    gl_FragColor = vec4(col, alpha * uFade);
  }
`

const RIBBON_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RIBBON_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uFade;
  void main() {
    float across = abs(vUv.y - 0.5) * 2.0;
    float feather = 1.0 - smoothstep(0.12, 1.0, across);
    float a = feather * 0.24 * uFade;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(1.0, 0.95, 0.86), vec3(0.78, 0.88, 1.0), across);
    gl_FragColor = vec4(col, a);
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
    gl_FragColor = vec4(mix(uColor * 0.05, uColor, day), uFade);
  }
`

const BILLBOARD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const BILLBOARD_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uRate;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    vec2 uv = vUv - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 28.0);
    float halo = exp(-d * d * 4.5) * 0.45;
    float rayH = exp(-abs(uv.y) * 52.0) * exp(-abs(uv.x) * 6.5);
    float rayV = exp(-abs(uv.x) * 52.0) * exp(-abs(uv.y) * 6.5);
    float breath = 0.82 + 0.18 * sin(uTime * uRate);
    float a = (core + halo + (rayH + rayV) * 0.5) * breath * uFade;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, min(a, 1.0));
  }
`

const DUST_VERT = /* glsl */ `
  attribute float aT;
  attribute float aSize;
  uniform float uTime;
  uniform float uFade;
  uniform float uPixelRatio;
  varying float vT;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 0.5);
    gl_PointSize = clamp(aSize * uPixelRatio * (42.0 / dist), 1.6, 5.2 * uPixelRatio);
    vT = aT;
    float distToCenter = abs(aT - 0.5);
    float pulsePos = 0.5 - fract(uTime * 0.14) * 0.5;
    float wave = exp(-pow((distToCenter - pulsePos) * 14.0, 2.0));
    float meetGlow = exp(-pow(distToCenter * 4.8, 2.0)) * (0.65 + 0.35 * sin(uTime * 1.4));
    vAlpha = (0.52 + 0.45 * wave + 0.25 * meetGlow) * uFade;
    gl_Position = projectionMatrix * mv;
  }
`

const DUST_FRAG = /* glsl */ `
  varying float vT;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float a = exp(-d * d * 12.0) * vAlpha;
    if (a < 0.01) discard;
    vec3 cold = vec3(0.74, 0.88, 1.0);
    vec3 mid = vec3(1.0, 0.90, 0.68);
    vec3 warm = vec3(1.0, 0.94, 0.82);
    vec3 col = vT < 0.5 ? mix(cold, mid, vT * 2.0) : mix(mid, warm, (vT - 0.5) * 2.0);
    gl_FragColor = vec4(col, a);
  }
`

const POINT_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uFade;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 0.5);
    gl_PointSize = clamp(aSize * uPixelRatio * (36.0 / dist), 1.2, 6.0 * uPixelRatio);
    vColor = aColor;
    vAlpha = uFade;
    gl_Position = projectionMatrix * mv;
  }
`

const POINT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float a = exp(-d * d * 14.0) * vAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a);
  }
`

function orbitAboutSun(out: THREE.Vector3, offset: THREE.Vector3, angle: number) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  out.set(SUN_POS.x + offset.x * c + offset.z * s, SUN_POS.y + offset.y, SUN_POS.z - offset.x * s + offset.z * c)
}

function aimLight(target: THREE.Vector3, body: THREE.Vector3) {
  _light.copy(SUN_POS).sub(body)
  const len = _light.length()
  if (len > 1e-5) _light.multiplyScalar(1 / len)
  target.copy(_light)
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function bezier(out: THREE.Vector3, t: number) {
  const u = 1 - t
  out.set(0, 0, 0).addScaledVector(P0, u * u).addScaledVector(P1, 2 * u * t).addScaledVector(P2, t * t)
}

function lightUniform() {
  return { value: new THREE.Vector3(1, 0, 0) }
}

/** 近地轨道上的太阳系、垂落的银河与牛郎织女鹊桥。居家态整组不绘制。 */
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
  const moonMesh = useRef<THREE.Mesh>(null)
  const ioMesh = useRef<THREE.Mesh>(null)
  const europaMesh = useRef<THREE.Mesh>(null)
  const corona = useRef<THREE.Mesh>(null)
  const vega = useRef<THREE.Mesh>(null)
  const altair = useRef<THREE.Mesh>(null)
  const walkMat = useRef<THREE.MeshBasicMaterial>(null)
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
  const vegaMat = useRef<THREE.ShaderMaterial>(null)
  const altairMat = useRef<THREE.ShaderMaterial>(null)
  const bridgeMat = useRef<THREE.ShaderMaterial>(null)
  const starMat = useRef<THREE.ShaderMaterial>(null)
  const lyraLine = useRef<THREE.LineSegments>(null)
  const altairLine = useRef<THREE.LineSegments>(null)
  const bridgeLine = useRef<THREE.Line>(null)

  const earthGeo = useMemo(() => new THREE.SphereGeometry(17.5, 96, 72), [])
  const earthAtmoGeo = useMemo(() => new THREE.SphereGeometry(18.1, 96, 72), [])
  const walkGeo = useMemo(() => new THREE.RingGeometry(4.48, 4.5, 128), [])
  const sunGeo = useMemo(() => new THREE.SphereGeometry(2.6, 48, 36), [])
  const coronaGeo = useMemo(() => new THREE.PlaneGeometry(28, 28), [])
  const moonGeo = useMemo(() => new THREE.SphereGeometry(2.2, 64, 48), [])
  const saturnGeo = useMemo(() => new THREE.SphereGeometry(4.6, 64, 48), [])
  const saturnAtmoGeo = useMemo(() => new THREE.SphereGeometry(4.83, 64, 48), [])
  const saturnRingGeo = useMemo(() => new THREE.RingGeometry(6.4, 12.8, 160, 1), [])
  const jupiterGeo = useMemo(() => new THREE.SphereGeometry(8.6, 64, 48), [])
  const jupiterAtmoGeo = useMemo(() => new THREE.SphereGeometry(9.03, 64, 48), [])
  const ioGeo = useMemo(() => new THREE.SphereGeometry(0.42, 24, 18), [])
  const europaGeo = useMemo(() => new THREE.SphereGeometry(0.32, 24, 18), [])
  const marsGeo = useMemo(() => new THREE.SphereGeometry(3.6, 48, 36), [])
  const marsAtmoGeo = useMemo(() => new THREE.SphereGeometry(3.78, 48, 36), [])
  const neptuneGeo = useMemo(() => new THREE.SphereGeometry(4.6, 48, 36), [])
  const neptuneAtmoGeo = useMemo(() => new THREE.SphereGeometry(4.83, 48, 36), [])
  const vegaGeo = useMemo(() => new THREE.PlaneGeometry(3.6, 3.6), [])
  const altairGeo = useMemo(() => new THREE.PlaneGeometry(3.2, 3.2), [])

  const companionGeo = useMemo(() => {
    const lyra = [
      [-4.9, 12.8, -61.7],
      [-3.2, 11.9, -61.5],
      [-4.0, 9.9, -61.6],
      [-5.7, 10.8, -61.8],
    ]
    const shoulders = [
      [5.8, 9.6, -61.8],
      [10.1, 6.7, -62.2],
    ]
    const pos = new Float32Array(6 * 3)
    const color = new Float32Array(6 * 3)
    const size = new Float32Array(6)
    const cold = new THREE.Color('#cfe4ff')
    const warm = new THREE.Color('#fff1d4')
    lyra.forEach((p, i) => {
      pos.set(p, i * 3)
      color.set([cold.r, cold.g, cold.b], i * 3)
      size[i] = 1.6
    })
    shoulders.forEach((p, i) => {
      const n = i + 4
      pos.set(p, n * 3)
      color.set([warm.r, warm.g, warm.b], n * 3)
      size[n] = 1.8
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return geo
  }, [])

  const lyraLineGeo = useMemo(() => {
    const vega = [-7.0, 14.5, -62]
    const stars = [
      [-4.9, 12.8, -61.7],
      [-3.2, 11.9, -61.5],
      [-4.0, 9.9, -61.6],
      [-5.7, 10.8, -61.8],
    ]
    const seq = [vega, stars[0], stars[1], stars[2], stars[3], stars[0]]
    const pos = new Float32Array(5 * 6)
    for (let i = 0; i < 5; i++) {
      const a = seq[i] ?? vega
      const b = seq[i + 1] ?? stars[0]
      pos.set([...a, ...b], i * 6)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return geo
  }, [])

  const altairLineGeo = useMemo(() => {
    const pos = new Float32Array([
      5.8, 9.6, -61.8, 8.0, 8.2, -62,
      8.0, 8.2, -62, 10.1, 6.7, -62.2,
    ])
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return geo
  }, [])

  const bridge = useMemo(() => {
    const rng = createRng(77001)
    const count = 900
    const pos = new Float32Array(count * 3)
    const ts = new Float32Array(count)
    const size = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const t = 0.02 + rng() * 0.96
      bezier(_bez, t)
      _a.copy(P1).sub(P0).multiplyScalar(2 * (1 - t))
      _b.copy(P2).sub(P1).multiplyScalar(2 * t)
      _tan.copy(_a).add(_b)
      if (_tan.lengthSq() < 1e-8) _tan.set(0, 1, 0)
      _tan.normalize()
      _side.crossVectors(_tan, _constUp)
      if (_side.lengthSq() < 1e-8) _side.set(1, 0, 0)
      _side.normalize()
      const width = 1.15 * Math.sin(Math.PI * t)
      const thick = 0.35 * Math.sin(Math.PI * t)
      const across = (rng() - 0.5) * 2 * width
      const lift = (rng() - 0.5) * 2 * thick
      pos[i * 3] = _bez.x + _side.x * across
      pos[i * 3 + 1] = _bez.y + lift
      pos[i * 3 + 2] = _bez.z + _side.z * across
      ts[i] = t
      size[i] = 0.9 + rng() * 0.7
    }
    const points = new THREE.BufferGeometry()
    points.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    points.setAttribute('aT', new THREE.BufferAttribute(ts, 1))
    points.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    const linePos = new Float32Array(64 * 3)
    for (let i = 0; i < 64; i++) {
      bezier(_bez, i / 63)
      linePos[i * 3] = _bez.x
      linePos[i * 3 + 1] = _bez.y
      linePos[i * 3 + 2] = _bez.z
    }
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3))
    const lineMat = new THREE.LineBasicMaterial({
      color: '#f7e4bc',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    })
    const line = new THREE.Line(lineGeo, lineMat)
    const segs = 48
    const ribbonPos = new Float32Array((segs + 1) * 2 * 3)
    const ribbonUv = new Float32Array((segs + 1) * 2 * 2)
    const ribbonIndex = new Uint16Array(segs * 6)
    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      bezier(_bez, t)
      _a.copy(P1).sub(P0).multiplyScalar(2 * (1 - t))
      _b.copy(P2).sub(P1).multiplyScalar(2 * t)
      _tan.copy(_a).add(_b)
      if (_tan.lengthSq() < 1e-8) _tan.set(1, 0, 0)
      _tan.normalize()
      _side.crossVectors(_tan, _constUp)
      if (_side.lengthSq() < 1e-8) _side.set(1, 0, 0)
      _side.normalize().multiplyScalar(0.24)
      const base = i * 2
      ribbonPos.set([_bez.x - _side.x, _bez.y - _side.y, _bez.z - _side.z], base * 3)
      ribbonPos.set([_bez.x + _side.x, _bez.y + _side.y, _bez.z + _side.z], (base + 1) * 3)
      ribbonUv.set([t, 0, t, 1], base * 2)
      if (i < segs) {
        const vi = i * 2
        ribbonIndex.set([vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2], i * 6)
      }
    }
    const ribbon = new THREE.BufferGeometry()
    ribbon.setAttribute('position', new THREE.BufferAttribute(ribbonPos, 3))
    ribbon.setAttribute('uv', new THREE.BufferAttribute(ribbonUv, 2))
    ribbon.setIndex(new THREE.BufferAttribute(ribbonIndex, 1))
    return { points, lineGeo, line, ribbon }
  }, [])

  const earthUniforms = useMemo(() => ({ uLightDir: lightUniform(), uTime: { value: 0 }, uFade: { value: 0 } }), [])
  const earthAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const sunUniforms = useMemo(() => ({ uTime: { value: 0 }, uFade: { value: 0 } }), [])
  const coronaUniforms = useMemo(() => ({ uTime: { value: 0 }, uFade: { value: 0 } }), [])
  const moonUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const saturnUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const saturnAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uColor: { value: new THREE.Color('#f0d2a4') }, uPower: { value: 3.6 }, uFade: { value: 0 } }), [])
  const saturnRingUniforms = useMemo(() => ({ uLightDir: lightUniform(), uPlanetCenter: { value: new THREE.Vector3() }, uFade: { value: 0 } }), [])
  const jupiterUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const jupiterAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uColor: { value: new THREE.Color('#f2b56a') }, uPower: { value: 3.2 }, uFade: { value: 0 } }), [])
  const marsUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const marsAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uColor: { value: new THREE.Color('#eb8f61') }, uPower: { value: 3.1 }, uFade: { value: 0 } }), [])
  const neptuneUniforms = useMemo(() => ({ uLightDir: lightUniform(), uFade: { value: 0 } }), [])
  const neptuneAtmoUniforms = useMemo(() => ({ uLightDir: lightUniform(), uColor: { value: new THREE.Color('#42a3ff') }, uPower: { value: 3.3 }, uFade: { value: 0 } }), [])
  const ioUniforms = useMemo(() => ({ uLightDir: lightUniform(), uColor: { value: new THREE.Color('#e6cc7a') }, uFade: { value: 0 } }), [])
  const europaUniforms = useMemo(() => ({ uLightDir: lightUniform(), uColor: { value: new THREE.Color('#d8e6f2') }, uFade: { value: 0 } }), [])
  const vegaUniforms = useMemo(() => ({ uColor: { value: new THREE.Color(0.82, 0.92, 1) }, uTime: { value: 0 }, uRate: { value: 1.1 }, uFade: { value: 0 } }), [])
  const altairUniforms = useMemo(() => ({ uColor: { value: new THREE.Color(1, 0.94, 0.82) }, uTime: { value: 0 }, uRate: { value: 0.95 }, uFade: { value: 0 } }), [])
  const bridgeUniforms = useMemo(() => ({ uTime: { value: 0 }, uFade: { value: 0 }, uPixelRatio: { value: 1 } }), [])
  const starUniforms = useMemo(() => ({ uFade: { value: 0 }, uPixelRatio: { value: 1 } }), [])

  useEffect(() => {
    const geos = [
      earthGeo, earthAtmoGeo, walkGeo, sunGeo, coronaGeo, moonGeo, saturnGeo, saturnAtmoGeo, saturnRingGeo,
      jupiterGeo, jupiterAtmoGeo, ioGeo, europaGeo, marsGeo, marsAtmoGeo, neptuneGeo, neptuneAtmoGeo,
      vegaGeo, altairGeo, companionGeo, lyraLineGeo, altairLineGeo, bridge.points, bridge.lineGeo, bridge.ribbon,
    ]
    return () => {
      geos.forEach((geo) => geo.dispose())
      ;[
        earthMat, earthAtmoMat, sunMat, coronaMat, moonMat, saturnMat, saturnAtmoMat, saturnRingMat,
        jupiterMat, jupiterAtmoMat, marsMat, marsAtmoMat, neptuneMat, neptuneAtmoMat,
        ioMat, europaMat, vegaMat, altairMat, bridgeMat, starMat,
      ].forEach((mat) => mat.current?.dispose())
      walkMat.current?.dispose()
      const lyra = lyraLine.current?.material
      const pole = altairLine.current?.material
      const arc = bridgeLine.current?.material
      if (lyra && !Array.isArray(lyra)) lyra.dispose()
      if (pole && !Array.isArray(pole)) pole.dispose()
      if (arc && !Array.isArray(arc)) arc.dispose()
      const bridgeMatLine = bridge.line.material
      if (!Array.isArray(bridgeMatLine)) bridgeMatLine.dispose()
    }
  }, [
    earthGeo, earthAtmoGeo, walkGeo, sunGeo, coronaGeo, moonGeo, saturnGeo, saturnAtmoGeo, saturnRingGeo,
    jupiterGeo, jupiterAtmoGeo, ioGeo, europaGeo, marsGeo, marsAtmoGeo, neptuneGeo, neptuneAtmoGeo,
    vegaGeo, altairGeo, companionGeo, lyraLineGeo, altairLineGeo, bridge,
  ])

  useFrame(({ clock, camera, gl }, delta) => {
    const fade = smoothstep(0.45, 0.95, galaxyMorph.value)
    const time = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    const ratio = gl.getPixelRatio()
    if (root.current) root.current.visible = fade > 0.002
    const opaque = fade > 0.99

    const paint = (mat: THREE.ShaderMaterial | null, body: THREE.Vector3) => {
      if (!mat) return
      aimLight(mat.uniforms.uLightDir.value as THREE.Vector3, body)
      mat.uniforms.uFade.value = fade
      if (mat.uniforms.uTime) mat.uniforms.uTime.value = time
      mat.transparent = !opaque
      mat.depthWrite = true
    }

    if (earthSpin.current) earthSpin.current.rotation.y += dt * 0.006
    _orbit.set(0, -20.2, -20)
    paint(earthMat.current, _orbit)
    if (earthAtmoMat.current) {
      aimLight(earthAtmoMat.current.uniforms.uLightDir.value as THREE.Vector3, _orbit)
      earthAtmoMat.current.uniforms.uFade.value = fade
    }
    if (walkMat.current) walkMat.current.opacity = 0.13 * fade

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

    const moonAngle = -1.15 + time * 0.026
    _moon.set(30 * Math.sin(moonAngle), -6 + 5.5 * Math.cos(moonAngle - 0.35), -30 * Math.cos(moonAngle))
    if (moonMesh.current) {
      moonMesh.current.position.copy(_moon)
      moonMesh.current.rotation.y = moonAngle + Math.PI
    }
    paint(moonMat.current, _moon)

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
      orbitAboutSun(_orbit, offset, time * orbitSpeed)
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
    stepPlanet(saturnRoot.current, saturnSpin.current, SATURN_OFFSET, 0.0018, 0.026, saturnMat.current, saturnAtmoMat.current, saturnRingMat.current)
    stepPlanet(jupiterRoot.current, jupiterSpin.current, JUPITER_OFFSET, 0.0014, 0.045, jupiterMat.current, jupiterAtmoMat.current, null)
    stepPlanet(marsRoot.current, marsSpin.current, MARS_OFFSET, 0.0024, 0.020, marsMat.current, marsAtmoMat.current, null)
    stepPlanet(neptuneRoot.current, neptuneSpin.current, NEPTUNE_OFFSET, 0.0012, 0.032, neptuneMat.current, neptuneAtmoMat.current, null)

    const placeMoon = (mesh: THREE.Mesh | null, mat: THREE.ShaderMaterial | null, radius: number, tilt: number, speed: number) => {
      if (!mesh || !jupiterRoot.current) return
      const angle = time * speed
      const c = Math.cos(angle) * radius
      const s = Math.sin(angle) * radius
      mesh.position.set(c, s * Math.sin(tilt), s * Math.cos(tilt))
      if (!mat) return
      _world.set(jupiterRoot.current.position.x + mesh.position.x, jupiterRoot.current.position.y + mesh.position.y, jupiterRoot.current.position.z + mesh.position.z)
      aimLight(mat.uniforms.uLightDir.value as THREE.Vector3, _world)
      mat.uniforms.uFade.value = fade
      mat.transparent = !opaque
      mat.depthWrite = true
    }
    placeMoon(ioMesh.current, ioMat.current, 13.8, 0.08, 0.14)
    placeMoon(europaMesh.current, europaMat.current, 17.5, -0.06, 0.09)

    if (vega.current) vega.current.lookAt(camera.position)
    if (altair.current) altair.current.lookAt(camera.position)
    if (vegaMat.current) {
      vegaMat.current.uniforms.uTime.value = time
      vegaMat.current.uniforms.uFade.value = fade
    }
    if (altairMat.current) {
      altairMat.current.uniforms.uTime.value = time
      altairMat.current.uniforms.uFade.value = fade
    }
    if (bridgeMat.current) {
      bridgeMat.current.uniforms.uTime.value = time
      bridgeMat.current.uniforms.uFade.value = fade
      bridgeMat.current.uniforms.uPixelRatio.value = ratio
    }
    if (starMat.current) {
      starMat.current.uniforms.uFade.value = fade
      starMat.current.uniforms.uPixelRatio.value = ratio
    }
    const lyraMat = lyraLine.current?.material
    const poleMat = altairLine.current?.material
    const arcMat = bridgeLine.current?.material
    if (lyraMat && !Array.isArray(lyraMat)) lyraMat.opacity = 0.22 * fade
    if (poleMat && !Array.isArray(poleMat)) poleMat.opacity = 0.26 * fade
    if (arcMat && !Array.isArray(arcMat)) arcMat.opacity = 0.18 * fade
  })

  return (
    <group ref={root} visible={false}>
      <group ref={earthSpin} position={[0, -20.2, -20]} rotation={[0, 0, 0.41]}>
        <mesh dispose={null} renderOrder={2} raycast={() => null}>
          <primitive object={earthGeo} attach="geometry" />
          <shaderMaterial ref={earthMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={EARTH_FRAG} uniforms={earthUniforms} transparent depthTest depthWrite fog={false} />
        </mesh>
        <mesh dispose={null} renderOrder={3} raycast={() => null}>
          <primitive object={earthAtmoGeo} attach="geometry" />
          <shaderMaterial ref={earthAtmoMat} dispose={null} vertexShader={ATMO_VERT} fragmentShader={EARTH_ATMO_FRAG} uniforms={earthAtmoUniforms} transparent depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      </group>
      <mesh dispose={null} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.35, 0]} renderOrder={2} raycast={() => null}>
        <primitive object={walkGeo} attach="geometry" />
        <meshBasicMaterial ref={walkMat} color="#b4dcff" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>

      <mesh position={SUN_POS} dispose={null} renderOrder={2} raycast={() => null}>
        <primitive object={sunGeo} attach="geometry" />
        <shaderMaterial ref={sunMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={SUN_FRAG} uniforms={sunUniforms} transparent depthTest depthWrite fog={false} />
      </mesh>
      <mesh ref={corona} position={SUN_POS} dispose={null} renderOrder={3} raycast={() => null}>
        <primitive object={coronaGeo} attach="geometry" />
        <shaderMaterial ref={coronaMat} dispose={null} vertexShader={BILLBOARD_VERT} fragmentShader={CORONA_FRAG} uniforms={coronaUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </mesh>

      <mesh ref={moonMesh} dispose={null} renderOrder={2} raycast={() => null}>
        <primitive object={moonGeo} attach="geometry" />
        <shaderMaterial ref={moonMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={MOON_FRAG} uniforms={moonUniforms} transparent depthTest depthWrite fog={false} />
      </mesh>

      <group ref={saturnRoot}>
        <group ref={saturnSpin} rotation={[0.95, 0.15, -0.44]}>
          <mesh dispose={null} renderOrder={2} raycast={() => null}>
            <primitive object={saturnGeo} attach="geometry" />
            <shaderMaterial ref={saturnMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={SATURN_FRAG} uniforms={saturnUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh dispose={null} renderOrder={3} raycast={() => null}>
            <primitive object={saturnAtmoGeo} attach="geometry" />
            <shaderMaterial ref={saturnAtmoMat} dispose={null} vertexShader={ATMO_VERT} fragmentShader={ATMO_FRAG} uniforms={saturnAtmoUniforms} transparent depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} dispose={null} renderOrder={3} raycast={() => null}>
            <primitive object={saturnRingGeo} attach="geometry" />
            <shaderMaterial ref={saturnRingMat} dispose={null} vertexShader={RING_VERT} fragmentShader={SATURN_RING_FRAG} uniforms={saturnRingUniforms} transparent depthWrite={false} side={THREE.DoubleSide} fog={false} />
          </mesh>
        </group>
      </group>

      <group ref={jupiterRoot}>
        <group ref={jupiterSpin} rotation={[0.06, 0, 0.05]}>
          <mesh dispose={null} renderOrder={2} raycast={() => null}>
            <primitive object={jupiterGeo} attach="geometry" />
            <shaderMaterial ref={jupiterMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={JUPITER_FRAG} uniforms={jupiterUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh dispose={null} renderOrder={3} raycast={() => null}>
            <primitive object={jupiterAtmoGeo} attach="geometry" />
            <shaderMaterial ref={jupiterAtmoMat} dispose={null} vertexShader={ATMO_VERT} fragmentShader={ATMO_FRAG} uniforms={jupiterAtmoUniforms} transparent depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        </group>
        <mesh ref={ioMesh} dispose={null} renderOrder={2} raycast={() => null}>
          <primitive object={ioGeo} attach="geometry" />
          <shaderMaterial ref={ioMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={MOONLET_FRAG} uniforms={ioUniforms} transparent depthTest depthWrite fog={false} />
        </mesh>
        <mesh ref={europaMesh} dispose={null} renderOrder={2} raycast={() => null}>
          <primitive object={europaGeo} attach="geometry" />
          <shaderMaterial ref={europaMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={MOONLET_FRAG} uniforms={europaUniforms} transparent depthTest depthWrite fog={false} />
        </mesh>
      </group>

      <group ref={marsRoot}>
        <group ref={marsSpin} rotation={[0.18, 0, 0.44]}>
          <mesh dispose={null} renderOrder={2} raycast={() => null}>
            <primitive object={marsGeo} attach="geometry" />
            <shaderMaterial ref={marsMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={MARS_FRAG} uniforms={marsUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh dispose={null} renderOrder={3} raycast={() => null}>
            <primitive object={marsAtmoGeo} attach="geometry" />
            <shaderMaterial ref={marsAtmoMat} dispose={null} vertexShader={ATMO_VERT} fragmentShader={ATMO_FRAG} uniforms={marsAtmoUniforms} transparent depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        </group>
      </group>

      <group ref={neptuneRoot}>
        <group ref={neptuneSpin} rotation={[0.22, 0, -0.49]}>
          <mesh dispose={null} renderOrder={2} raycast={() => null}>
            <primitive object={neptuneGeo} attach="geometry" />
            <shaderMaterial ref={neptuneMat} dispose={null} vertexShader={BODY_VERT} fragmentShader={NEPTUNE_FRAG} uniforms={neptuneUniforms} transparent depthTest depthWrite fog={false} />
          </mesh>
          <mesh dispose={null} renderOrder={3} raycast={() => null}>
            <primitive object={neptuneAtmoGeo} attach="geometry" />
            <shaderMaterial ref={neptuneAtmoMat} dispose={null} vertexShader={ATMO_VERT} fragmentShader={ATMO_FRAG} uniforms={neptuneAtmoUniforms} transparent depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        </group>
      </group>

      <mesh ref={vega} position={[-7.0, 14.5, -62]} dispose={null} renderOrder={3} raycast={() => null}>
        <primitive object={vegaGeo} attach="geometry" />
        <shaderMaterial ref={vegaMat} dispose={null} vertexShader={BILLBOARD_VERT} fragmentShader={BILLBOARD_FRAG} uniforms={vegaUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </mesh>
      <mesh ref={altair} position={[8.0, 8.2, -62]} dispose={null} renderOrder={3} raycast={() => null}>
        <primitive object={altairGeo} attach="geometry" />
        <shaderMaterial ref={altairMat} dispose={null} vertexShader={BILLBOARD_VERT} fragmentShader={BILLBOARD_FRAG} uniforms={altairUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </mesh>
      <points geometry={companionGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
        <shaderMaterial ref={starMat} dispose={null} vertexShader={POINT_VERT} fragmentShader={POINT_FRAG} uniforms={starUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>
      <lineSegments ref={lyraLine} geometry={lyraLineGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
        <lineBasicMaterial color="#a9ceff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </lineSegments>
      <lineSegments ref={altairLine} geometry={altairLineGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
        <lineBasicMaterial color="#ffe0a8" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </lineSegments>
      <mesh geometry={bridge.ribbon} dispose={null} frustumCulled={false} renderOrder={3} raycast={() => null}>
        <shaderMaterial vertexShader={RIBBON_VERT} fragmentShader={RIBBON_FRAG} uniforms={bridgeUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
      <points geometry={bridge.points} frustumCulled={false} renderOrder={3} raycast={() => null}>
        <shaderMaterial ref={bridgeMat} dispose={null} vertexShader={DUST_VERT} fragmentShader={DUST_FRAG} uniforms={bridgeUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>
      <primitive ref={bridgeLine} object={bridge.line} />
    </group>
  )
}
