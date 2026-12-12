import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng } from '../textures/canvasKit'
import { galaxyMorph } from './galaxyState'

/** 后方伴星保持原来的月牙方向 */
const MOON_LIGHT_DIR = new THREE.Vector3(0.75, 0.45, 0.48).normalize()
/** 左侧巨行星侧逆光：大半夜面，只留右侧一条月牙 */
const PLANET_LIGHT_DIR = new THREE.Vector3(0.84, 0.34, -0.52).normalize()
const AMBER_LIGHT_DIR = new THREE.Vector3(0.18, 0.36, 0.91).normalize()
const VIOLET_LIGHT_DIR = new THREE.Vector3(-0.38, 0.42, 0.05).normalize()
const PLAYER_CENTER = new THREE.Vector3(0, 1.6, 0)
const _constWorldUp = new THREE.Vector3(0, 1, 0)
const PLANET_POSITION: [number, number, number] = [-14, 6.2, -40]
const PLANET_POS = new THREE.Vector3(...PLANET_POSITION)
const PLANET_RADIUS = 2.35
const Z_AXIS = new THREE.Vector3(0, 0, 1)

const NOISE = /* glsl */ `
  float hash13(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec3(1.2, 4.7, 2.1);
      a *= 0.5;
    }
    return v;
  }
`

const PLANET_VERT = /* glsl */ `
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

const PLANET_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLight;
  uniform float uFade;
  uniform float uTime;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;

  void main() {
    vec3 n = normalize(vObj);
    float turb = fbm(n * 5.4 + vec3(uTime * 0.02, 0.4, 0.15));
    float lat = n.y + (turb - 0.5) * 0.16;
    float band = sin(lat * 18.0 + turb * 1.5);
    float band2 = sin(lat * 34.0 - turb * 2.0 + n.x * 2.4);
    vec3 silver = vec3(0.56, 0.68, 0.88);
    vec3 champagne = vec3(0.88, 0.78, 0.62);
    vec3 indigo = vec3(0.14, 0.20, 0.34);
    vec3 rose = vec3(0.55, 0.38, 0.56);
    vec3 albedo = mix(indigo, silver, smoothstep(-0.25, 0.7, band));
    albedo = mix(albedo, champagne, smoothstep(0.28, 0.86, band2) * 0.5);
    albedo = mix(albedo, rose, smoothstep(0.6, 0.9, turb) * 0.32);

    vec3 N = normalize(vNormal);
    vec3 L = normalize(uLight);
    float ndl = dot(N, L);
    float day = smoothstep(-0.06, 0.14, ndl) * pow(max(ndl, 0.0), 0.72);
    vec3 night = vec3(0.008, 0.014, 0.05);
    vec3 color = mix(night, albedo, day);

    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    float limb = smoothstep(-0.18, 0.25, ndl);
    color += vec3(0.40, 0.62, 0.92) * fres * limb * 0.9;
    color += vec3(0.95, 0.78, 0.48) * fres * fres * limb * 0.55;
    gl_FragColor = vec4(color, uFade);
  }
`

const ATMO_VERT = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const ATMO_FRAG = /* glsl */ `
  uniform float uFade;
  varying vec3 vNormal;
  void main() {
    float rim = pow(0.68 - dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 3.4);
    rim = clamp(rim, 0.0, 1.0);
    vec3 col = vec3(0.45, 0.66, 0.95) * rim + vec3(0.95, 0.78, 0.46) * rim * rim * 0.55;
    gl_FragColor = vec4(col, rim * uFade * 0.7);
  }
`

const RING_VERT = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vLocal;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vLocal = position.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const RING_FRAG = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uPlanetCenter;
  uniform float uPlanetRadius;
  uniform float uFade;
  uniform float uInnerRadius;
  uniform float uOuterRadius;
  uniform float uAlphaMin;
  uniform float uAlphaMax;
  uniform vec3 uTintA;
  uniform vec3 uTintB;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vLocal;

  void main() {
    float r = length(vLocal);
    float t = clamp((r - uInnerRadius) / (uOuterRadius - uInnerRadius), 0.0, 1.0);
    float ang = atan(vLocal.y, vLocal.x);
    float rings = 0.78 + 0.22 * sin(t * 150.0 + sin(ang * 3.0) * 0.35);
    float belts = 0.8 + 0.2 * sin(t * 28.0 + 0.7);
    float cassini = smoothstep(0.02, 0.0, abs(t - 0.46) - 0.014);
    float gap = smoothstep(0.012, 0.0, abs(t - 0.74) - 0.008);
    float mottling = 0.9 + 0.1 * sin(ang * 22.0 + t * 36.0);
    float ice = rings * belts * mottling * (1.0 - cassini) * (1.0 - gap * 0.85);
    vec3 iceCol = mix(uTintA, uTintB, belts);
    iceCol = mix(iceCol, uTintA * 0.72, smoothstep(0.75, 1.0, t));

    vec3 L = normalize(uLight);
    float facing = abs(dot(normalize(vNormal), L));
    float lit = 0.55 + 0.45 * smoothstep(0.0, 0.55, facing);
    vec3 oc = vWorld - uPlanetCenter;
    float tHit = -dot(oc, L);
    float impact = length(oc + L * tHit);
    float shadow = smoothstep(0.0, 0.5, tHit) * (1.0 - smoothstep(uPlanetRadius * 0.8, uPlanetRadius * 1.18, impact));

    vec3 color = iceCol * ice * mix(0.4, 1.0, lit);
    color = mix(color, vec3(0.02, 0.03, 0.05), shadow);
    float alpha = ice * mix(uAlphaMin, uAlphaMax, lit) * uFade;
    if (alpha < 0.012) discard;
    gl_FragColor = vec4(color, alpha);
  }
`

const MOON_VERT = PLANET_VERT

const MOON_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLight;
  uniform float uFade;
  uniform float uTime;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;

  void main() {
    vec3 n = normalize(vObj);
    float shore = fbm(n * 2.6);
    float glacier = smoothstep(0.4, 0.72, shore);
    vec3 deep = vec3(0.015, 0.11, 0.28);
    vec3 ice = vec3(0.78, 0.93, 0.96);
    vec3 albedo = mix(deep, ice, glacier);
    float clouds = smoothstep(0.55, 0.78, fbm(n * 5.2 + vec3(0.0, uTime * 0.02, 0.4)));
    albedo = mix(albedo, vec3(0.96, 0.98, 1.0), clouds * 0.8);

    vec3 N = normalize(vNormal);
    float ndl = dot(N, normalize(uLight));
    float crescent = smoothstep(-0.03, 0.16, ndl);
    vec3 color = mix(vec3(0.003, 0.008, 0.022), albedo, crescent);
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    color += vec3(0.5, 0.82, 1.0) * fres * smoothstep(-0.2, 0.2, ndl) * 0.95;
    gl_FragColor = vec4(color, uFade);
  }
`

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uFade;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (58.0 / dist), 1.05, 6.5 * uPixelRatio);
    vColor = aColor;
    vAlpha = uFade;
    gl_Position = projectionMatrix * mv;
  }
`

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 16.0);
    float a = core * vAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a);
  }
`

const CORE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const CORE_FRAG =
  NOISE +
  /* glsl */ `
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float n = fbm(vec3(vUv * 4.5, 0.35));
    float body = exp(-pow(max(r, 0.0), 1.45) * 2.1) * (0.4 + 0.7 * n);
    float wisp = smoothstep(0.46, 0.78, n) * exp(-r * r * 0.9) * 0.55;
    float a = (body + wisp) * uFade;
    a *= smoothstep(1.0, 0.42, r);
    if (a < 0.02) discard;
    vec3 col = vec3(1.0, 0.91, 0.74) * body + vec3(0.66, 0.76, 1.0) * wisp;
    gl_FragColor = vec4(col, a);
  }
`

const FLOOR_VERT = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FLOOR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  varying vec2 vPos;

  void main() {
    float r = length(vPos);
    float ang = atan(vPos.y, vPos.x);
    float edge = 1.0 - smoothstep(7.4, 11.0, r);
    float ringA = exp(-pow((r - 2.8) * 46.0, 2.0));
    float ringB = exp(-pow((r - 5.4) * 52.0, 2.0));
    float ringC = exp(-pow((r - 8.2) * 58.0, 2.0));
    float marks = step(0.94, cos(ang * 36.0));
    float ticks = marks * (ringA + ringB + ringC);
    float spin = ang - uTime * 0.16;
    float cursor = exp(-pow(atan(sin(spin), cos(spin)) * 3.2, 2.0));
    float runner = cursor * ringB;
    vec3 gold = vec3(1.0, 0.84, 0.63);
    vec3 ice = vec3(0.62, 0.80, 1.0);
    vec3 rings = gold * ringA + ice * ringB + gold * ringC;
    rings += ice * ticks * 1.3 + gold * runner * 1.8;

    float swirl = 0.62 + 0.38 * sin(r * 0.72 - uTime * 0.07 + ang * 2.4);
    float dust = 0.35 + 0.2 * sin(vPos.x * 0.45 + uTime * 0.04) * sin(vPos.y * 0.38 - uTime * 0.035);
    vec3 water = vec3(0.06, 0.11, 0.26) * dust * swirl;

    float alpha = (ringA * 0.7 + ringB * 0.7 + ringC * 0.62 + ticks * 0.45 + runner * 0.8 + dust * 0.05) * edge * uFade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(rings + water, alpha);
  }
`

const BAND_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uFade;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 0.4);
    float nearFade = smoothstep(1.3, 2.8, dist);
    gl_PointSize = clamp(aSize * uPixelRatio * (26.0 / dist), 1.0, 6.5 * uPixelRatio);
    vColor = aColor;
    vAlpha = uFade * nearFade;
    gl_Position = projectionMatrix * mv;
  }
`

const BAND_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 14.0);
    float alpha = core * vAlpha;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`

const BAND_COUNT = 2600
const CLUSTER_COUNT = 720


function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function disposeMaterial(material: THREE.Material | null) {
  material?.dispose()
}

const AMBER_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLight;
  uniform float uFade;
  uniform float uTime;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vObj);
    float turb = fbm(n * 3.8 + vec3(uTime * 0.02, 0.4, 0.0));
    float lat = n.y + (turb - 0.5) * 0.32;
    float band1 = sin(lat * 15.0 + turb * 3.2);
    float band2 = sin(lat * 29.0 - turb * 2.5 + n.z * 1.6);
    vec3 amber = vec3(0.86, 0.56, 0.32);
    vec3 roseClay = vec3(0.68, 0.32, 0.38);
    vec3 creamGold = vec3(0.96, 0.84, 0.64);
    vec3 deepNight = vec3(0.022, 0.012, 0.036);
    vec3 albedo = mix(roseClay, amber, smoothstep(-0.4, 0.55, band1));
    albedo = mix(albedo, creamGold, smoothstep(0.2, 0.85, band2) * 0.62);
    vec3 N = normalize(vNormal);
    float ndl = dot(N, normalize(uLight));
    float day = smoothstep(-0.06, 0.14, ndl) * pow(max(ndl, 0.0), 0.72);
    vec3 color = mix(deepNight, albedo, day);
    vec3 V = normalize(cameraPosition - vWorld);
    color += vec3(1.0, 0.72, 0.45) * pow(1.0 - max(dot(N, V), 0.0), 2.8) * smoothstep(-0.18, 0.25, ndl) * 0.95;
    gl_FragColor = vec4(color, uFade);
  }
`

const AMBER_ATMO_FRAG = /* glsl */ `
  uniform float uFade;
  varying vec3 vNormal;
  void main() {
    float rim = pow(0.68 - dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 3.2);
    rim = clamp(rim, 0.0, 1.0);
    gl_FragColor = vec4(vec3(0.98, 0.66, 0.44) * rim, rim * uFade * 0.55);
  }
`

const VIOLET_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLight;
  uniform float uFade;
  uniform float uTime;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vObj);
    float turb = fbm(n * 4.4);
    float cracks = fbm(n * 9.0 + turb * 1.4);
    vec3 deepIndigo = vec3(0.16, 0.14, 0.34);
    vec3 violet = vec3(0.56, 0.42, 0.78);
    vec3 iceSilver = vec3(0.82, 0.86, 0.98);
    vec3 night = vec3(0.014, 0.010, 0.038);
    vec3 albedo = mix(deepIndigo, violet, smoothstep(0.35, 0.75, turb));
    albedo = mix(albedo, iceSilver, smoothstep(0.48, 0.82, cracks) * 0.7);
    vec3 N = normalize(vNormal);
    float ndl = dot(N, normalize(uLight));
    float day = smoothstep(-0.06, 0.14, ndl) * pow(max(ndl, 0.0), 0.72);
    vec3 color = mix(night, albedo, day);
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);
    color += vec3(0.76, 0.62, 1.0) * fres * smoothstep(-0.18, 0.25, ndl) * 0.9;
    gl_FragColor = vec4(color, uFade);
  }
`

const VIOLET_ATMO_FRAG = /* glsl */ `
  uniform float uFade;
  varying vec3 vNormal;
  void main() {
    float rim = pow(0.68 - dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 3.2);
    rim = clamp(rim, 0.0, 1.0);
    gl_FragColor = vec4(vec3(0.76, 0.62, 1.0) * rim, rim * uFade * 0.5);
  }
`

const MINI_MOON_FRAG =
  NOISE +
  /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uColor;
  uniform float uFade;
  varying vec3 vObj;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vObj);
    float rock = fbm(n * 6.5);
    vec3 albedo = mix(uColor * 0.42, uColor, smoothstep(0.35, 0.8, rock));
    vec3 N = normalize(vNormal);
    float ndl = dot(N, normalize(uLight));
    float day = smoothstep(-0.05, 0.15, ndl) * pow(max(ndl, 0.0), 0.75);
    vec3 color = mix(uColor * 0.06, albedo, day);
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    color += uColor * fres * smoothstep(-0.15, 0.3, ndl) * 0.28;
    gl_FragColor = vec4(color, uFade);
  }
`

const NEBULA_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uFade;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 0.5);
    gl_PointSize = clamp(aSize * uPixelRatio * (110.0 / dist), 10.0, 58.0 * uPixelRatio);
    vColor = aColor;
    vAlpha = uFade;
    gl_Position = projectionMatrix * mv;
  }
`

const NEBULA_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float alpha = exp(-d * d * 3.6) * 0.048 * vAlpha;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`

const BIRTH_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uFade;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 0.5);
    gl_PointSize = clamp(aSize * uPixelRatio * (48.0 / dist), 1.4, 9.0 * uPixelRatio);
    vColor = aColor;
    vAlpha = uFade;
    gl_Position = projectionMatrix * mv;
  }
`

const BIRTH_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 20.0);
    float rayH = exp(-abs(uv.y) * 46.0) * exp(-abs(uv.x) * 9.0);
    float rayV = exp(-abs(uv.x) * 46.0) * exp(-abs(uv.y) * 9.0);
    float alpha = (core + (rayH + rayV) * 0.35) * vAlpha;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, min(alpha, 0.95));
  }
`

const CONST_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uFade;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 0.5);
    gl_PointSize = clamp(aSize * uPixelRatio * (78.0 / dist), 1.3, 8.5 * uPixelRatio);
    vColor = aColor;
    vAlpha = uFade;
    gl_Position = projectionMatrix * mv;
  }
`

const CONST_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 18.0);
    float rayH = exp(-abs(uv.y) * 40.0) * exp(-abs(uv.x) * 8.0);
    float rayV = exp(-abs(uv.x) * 40.0) * exp(-abs(uv.y) * 8.0);
    float alpha = (core + (rayH + rayV) * 0.32) * vAlpha;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, min(alpha, 0.92));
  }
`

type GalaxyTone = 'warm' | 'ice'

function buildSpiralGalaxyGeometry(count: number, seed: number, maxRadius: number, armTwist: number, tone: GalaxyTone = 'warm') {
  const rng = createRng(seed)
  const pos = new Float32Array(count * 3)
  const color = new Float32Array(count * 3)
  const size = new Float32Array(count)
  const scratch = new THREE.Color()
  const gold = new THREE.Color('#fff3d4')
  const white = new THREE.Color('#fffaf2')
  const ice = new THREE.Color('#c5d8ff')
  const silver = new THREE.Color('#e4e9ff')
  const violet = new THREE.Color('#c4b6ee')
  const rose = new THREE.Color('#e7b7c6')
  for (let i = 0; i < count; i++) {
    const arm = i & 1
    const u = rng()
    const radius = u < 0.2 ? rng() * maxRadius * 0.1375 : maxRadius * 0.08 + Math.pow(rng(), 0.62) * maxRadius * 0.925
    const angle = Math.log(1 + radius * 1.65) * armTwist + arm * Math.PI + (rng() - 0.5) * 0.42
    const spread = (rng() - 0.5) * (0.16 + radius * 0.34) * (maxRadius / 4)
    pos[i * 3] = Math.cos(angle) * radius + Math.cos(angle + Math.PI / 2) * spread
    pos[i * 3 + 1] = Math.sin(angle) * radius + Math.sin(angle + Math.PI / 2) * spread
    pos[i * 3 + 2] = (rng() - 0.5) * (0.04 + radius * 0.025) * (maxRadius / 4)
    const coreRadius = maxRadius * 0.175
    if (tone === 'ice') {
      if (radius < coreRadius) scratch.copy(ice).lerp(silver, 1 - radius / coreRadius)
      else scratch.copy(arm ? ice : violet).lerp(silver, 0.28)
    } else if (radius < coreRadius) {
      scratch.copy(gold).lerp(white, 1 - radius / Math.max(coreRadius, 0.001))
    } else if (rng() < 0.07 && radius > maxRadius * 0.42) {
      scratch.copy(rose)
    } else {
      scratch.copy(arm ? ice : violet).lerp(gold, Math.exp(-radius * 0.32) * 0.45)
    }
    color[i * 3] = scratch.r
    color[i * 3 + 1] = scratch.g
    color[i * 3 + 2] = scratch.b
    size[i] = radius < coreRadius ? 2.8 + rng() * 1.6 : 1.45 + rng() * 1.5
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  return geo
}

type ConstellationSpec = {
  anchor: [number, number, number]
  scale: number
  color: string
  nodes: [number, number, number][]
  edges: [number, number][]
}

const CONSTELLATIONS: ConstellationSpec[] = [
  {
    anchor: [-4, 13.5, -28],
    scale: 2.1,
    color: '#f0d2a0',
    nodes: [[-2.2, 0.7, 0.8], [-1.1, -0.6, -0.9], [0.0, 0.35, 0.4], [1.15, -0.55, -0.7], [2.25, 0.85, 1.1]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    anchor: [24, 13, 2],
    scale: 2.3,
    color: '#9ec4ff',
    nodes: [[0, 1.8, 0.6], [0, 0.3, -0.5], [0, -1.7, 0.9], [-1.95, 0.65, -1.0], [1.95, 0.55, 0.8]],
    edges: [[0, 1], [1, 2], [3, 1], [1, 4]],
  },
  {
    anchor: [12, 11.5, 28],
    scale: 2.0,
    color: '#f0d2a0',
    nodes: [[-2.8, 0.9, 0.7], [-1.7, 0.65, -0.6], [-0.7, 0.25, 0.5], [0.25, -0.25, -0.8], [0.55, -1.25, 0.6], [1.85, -1.15, -0.5], [1.65, -0.1, 0.9]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  {
    anchor: [-26, 7.5, -10],
    scale: 2.2,
    color: '#a8d0ff',
    nodes: [[-1.1, 1.7, 0.8], [1.0, 1.5, -0.7], [-0.45, 0.05, 0.3], [0.0, 0.0, 0.0], [0.45, -0.05, -0.4], [-1.2, -1.6, -0.9], [1.15, -1.7, 0.7]],
    edges: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [0, 1], [5, 6]],
  },
  {
    anchor: [10, 26, 8],
    scale: 1.9,
    color: '#f5c6da',
    nodes: [[0, 1.5, 0.6], [-0.55, 0.2, -0.5], [0.55, 0.05, 0.7], [-0.4, -1.1, 0.4], [0.65, -1.25, -0.8]],
    edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4]],
  },
]

function buildConstellation(spec: ConstellationSpec) {
  const anchor = new THREE.Vector3(spec.anchor[0], spec.anchor[1], spec.anchor[2])
  const forward = new THREE.Vector3().copy(PLAYER_CENTER).sub(anchor)
  if (forward.lengthSq() < 1e-8) forward.set(0, 0, 1)
  forward.normalize()
  const right = new THREE.Vector3().crossVectors(_constWorldUp, forward)
  if (right.lengthSq() < 1e-8) right.set(1, 0, 0)
  right.normalize()
  const up = new THREE.Vector3().crossVectors(forward, right).normalize()
  const worlds = spec.nodes.map(([u, v, depth]) =>
    new THREE.Vector3(
      anchor.x + right.x * u * spec.scale + up.x * v * spec.scale + forward.x * depth * spec.scale,
      anchor.y + right.y * u * spec.scale + up.y * v * spec.scale + forward.y * depth * spec.scale,
      anchor.z + right.z * u * spec.scale + up.z * v * spec.scale + forward.z * depth * spec.scale,
    ),
  )
  const linePos = new Float32Array(spec.edges.length * 6)
  spec.edges.forEach(([a, b], index) => {
    const pa = worlds[a]
    const pb = worlds[b]
    if (!pa || !pb) return
    linePos[index * 6] = pa.x
    linePos[index * 6 + 1] = pa.y
    linePos[index * 6 + 2] = pa.z
    linePos[index * 6 + 3] = pb.x
    linePos[index * 6 + 4] = pb.y
    linePos[index * 6 + 5] = pb.z
  })
  const line = new THREE.BufferGeometry()
  line.setAttribute('position', new THREE.BufferAttribute(linePos, 3))
  line.computeBoundingSphere()
  return { line, worlds }
}

const MINI_MOONS = [
  { center: [-14, 6.2, -40] as [number, number, number], radius: 0.28, orbitRadius: 7.2, tiltX: 0.22, speed: 0.11, phase: 0.8, color: '#dce6f7', light: PLANET_LIGHT_DIR },
  { center: [-14, 6.2, -40] as [number, number, number], radius: 0.17, orbitRadius: 8.9, tiltX: -0.18, speed: -0.075, phase: 3.7, color: '#d8cbb8', light: PLANET_LIGHT_DIR },
  { center: [1.5, 5.2, 34] as [number, number, number], radius: 0.32, orbitRadius: 4.6, tiltX: 0.28, speed: 0.13, phase: 1.4, color: '#c8e4ff', light: MOON_LIGHT_DIR },
]


/** 星河态远处的行星、旋涡星系与月牙伴星。居家态整组不绘制。 */
export function CosmicWonders() {
  const root = useRef<THREE.Group>(null)
  const planetMesh = useRef<THREE.Mesh>(null)
  const ringMesh = useRef<THREE.Mesh>(null)
  const galaxy = useRef<THREE.Group>(null)
  const leftGalaxy = useRef<THREE.Group>(null)
  const zenithGalaxy = useRef<THREE.Group>(null)
  const leftBase = useRef(new THREE.Quaternion())
  const zenithBase = useRef(new THREE.Quaternion())
  const zenithAngle = useRef(0)
  const miniMeshes = useRef<(THREE.Mesh | null)[]>([])
  const amberMat = useRef<THREE.ShaderMaterial>(null)
  const amberAtmoMat = useRef<THREE.ShaderMaterial>(null)
  const violetMat = useRef<THREE.ShaderMaterial>(null)
  const violetAtmoMat = useRef<THREE.ShaderMaterial>(null)
  const violetRingMat = useRef<THREE.ShaderMaterial>(null)
  const miniMats = useRef<(THREE.ShaderMaterial | null)[]>([])
  const nebulaMat = useRef<THREE.ShaderMaterial>(null)
  const birthMat = useRef<THREE.ShaderMaterial>(null)
  const constMat = useRef<THREE.ShaderMaterial>(null)
  const planetMat = useRef<THREE.ShaderMaterial>(null)
  const atmoMat = useRef<THREE.ShaderMaterial>(null)
  const ringMat = useRef<THREE.ShaderMaterial>(null)
  const moonMat = useRef<THREE.ShaderMaterial>(null)
  const starMat = useRef<THREE.ShaderMaterial>(null)
  const coreMat = useRef<THREE.ShaderMaterial>(null)
  const galaxyBase = useRef(new THREE.Quaternion())
  const galaxySpin = useRef(new THREE.Quaternion())
  const spin = useRef(0)
  const floorMat = useRef<THREE.ShaderMaterial>(null)
  const bandMat = useRef<THREE.ShaderMaterial>(null)
  const clusterMat = useRef<THREE.ShaderMaterial>(null)

  const planetGeo = useMemo(() => new THREE.SphereGeometry(PLANET_RADIUS, 64, 48), [])
  const atmoGeo = useMemo(() => new THREE.SphereGeometry(2.55, 48, 32), [])
  const ringGeo = useMemo(() => new THREE.RingGeometry(3.25, 6.2, 160, 6), [])
  const moonGeo = useMemo(() => new THREE.SphereGeometry(2.4, 64, 48), [])
  const frontGalaxyGeo = useMemo(() => buildSpiralGalaxyGeometry(3200, 44107, 4.0, 2.35, 'warm'), [])
  const leftGalaxyGeo = useMemo(() => buildSpiralGalaxyGeometry(1200, 55221, 2.9, 2.35, 'ice'), [])
  const zenithGalaxyGeo = useMemo(() => buildSpiralGalaxyGeometry(2600, 66331, 5.4, 2.35, 'warm'), [])
  const frontCoreGeo = useMemo(() => new THREE.CircleGeometry(2.48, 48), [])
  const leftCoreGeo = useMemo(() => new THREE.CircleGeometry(1.8, 40), [])
  const zenithCoreGeo = useMemo(() => new THREE.CircleGeometry(3.35, 48), [])

  const planetUniforms = useMemo(() => ({ uLight: { value: PLANET_LIGHT_DIR }, uFade: { value: 0 }, uTime: { value: 0 } }), [])
  const atmoUniforms = useMemo(() => ({ uFade: { value: 0 } }), [])
  const ringUniforms = useMemo(
    () => ({
      uLight: { value: PLANET_LIGHT_DIR },
      uPlanetCenter: { value: PLANET_POS.clone() },
      uPlanetRadius: { value: PLANET_RADIUS },
      uInnerRadius: { value: 3.25 },
      uOuterRadius: { value: 6.2 },
      uAlphaMin: { value: 0.24 },
      uAlphaMax: { value: 0.58 },
      uTintA: { value: new THREE.Color(0.62, 0.74, 0.94) },
      uTintB: { value: new THREE.Color(0.93, 0.84, 0.68) },
      uFade: { value: 0 },
    }),
    [],
  )
  const moonUniforms = useMemo(() => ({ uLight: { value: MOON_LIGHT_DIR }, uFade: { value: 0 }, uTime: { value: 0 } }), [])
  const amberUniforms = useMemo(() => ({ uLight: { value: AMBER_LIGHT_DIR }, uFade: { value: 0 }, uTime: { value: 0 } }), [])
  const amberAtmoUniforms = useMemo(() => ({ uFade: { value: 0 } }), [])
  const violetUniforms = useMemo(() => ({ uLight: { value: VIOLET_LIGHT_DIR }, uFade: { value: 0 }, uTime: { value: 0 } }), [])
  const violetAtmoUniforms = useMemo(() => ({ uFade: { value: 0 } }), [])
  const violetRingUniforms = useMemo(
    () => ({
      uLight: { value: VIOLET_LIGHT_DIR },
      uPlanetCenter: { value: new THREE.Vector3(-24, 11.5, 20) },
      uPlanetRadius: { value: 1.35 },
      uInnerRadius: { value: 1.85 },
      uOuterRadius: { value: 2.95 },
      uAlphaMin: { value: 0.22 },
      uAlphaMax: { value: 0.48 },
      uTintA: { value: new THREE.Color('#c8b8ff') },
      uTintB: { value: new THREE.Color('#eef2ff') },
      uFade: { value: 0 },
    }),
    [],
  )
  const miniUniforms = useMemo(
    () =>
      MINI_MOONS.map((moon) => ({
        uLight: { value: moon.light },
        uColor: { value: new THREE.Color(moon.color) },
        uFade: { value: 0 },
      })),
    [],
  )
  const nebulaUniforms = useMemo(() => ({ uFade: { value: 0 }, uPixelRatio: { value: 1 } }), [])
  const birthUniforms = useMemo(() => ({ uFade: { value: 0 }, uPixelRatio: { value: 1 } }), [])
  const constUniforms = useMemo(() => ({ uFade: { value: 0 }, uPixelRatio: { value: 1 } }), [])
  const starUniforms = useMemo(() => ({ uFade: { value: 0 }, uPixelRatio: { value: 1 } }), [])
  const coreUniforms = useMemo(() => ({ uFade: { value: 0 } }), [])

  const floorGeo = useMemo(() => new THREE.CircleGeometry(11, 96), [])
  const bandGeo = useMemo(() => {
    const rng = createRng(33017)
    const pos = new Float32Array(BAND_COUNT * 3)
    const color = new Float32Array(BAND_COUNT * 3)
    const size = new Float32Array(BAND_COUNT)
    const gold = new THREE.Color('#ffe0b0')
    const ice = new THREE.Color('#b7d4ff')
    const scratch = new THREE.Color()
    for (let i = 0; i < BAND_COUNT; i++) {
      const radius = 7.4 + Math.pow(rng(), 0.72) * 8.2
      const theta = rng() * Math.PI * 2
      const band = rng() < 0.68
      const y = band ? 1.6 + (rng() - 0.5) * 5.2 : 1.6 + (rng() - 0.5) * 14
      pos[i * 3] = Math.cos(theta) * radius
      pos[i * 3 + 1] = y
      pos[i * 3 + 2] = Math.sin(theta) * radius
      scratch.copy(rng() < 0.55 ? ice : gold)
      const dim = 0.7 + rng() * 0.4
      color[i * 3] = scratch.r * dim
      color[i * 3 + 1] = scratch.g * dim
      color[i * 3 + 2] = scratch.b * dim
      size[i] = 1.5 + rng() * 2.1
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return geo
  }, [])
  const clusterGeo = useMemo(() => {
    const rng = createRng(77401)
    const pos = new Float32Array(CLUSTER_COUNT * 3)
    const color = new Float32Array(CLUSTER_COUNT * 3)
    const size = new Float32Array(CLUSTER_COUNT)
    const ice = new THREE.Color('#d5e6ff')
    const scratch = new THREE.Color()
    const center = new THREE.Vector3(16, 6.2, 22)
    for (let i = 0; i < CLUSTER_COUNT; i++) {
      const radius = Math.pow(rng(), 0.55) * 3.4
      const theta = rng() * Math.PI * 2
      const phi = Math.acos(2 * rng() - 1)
      pos[i * 3] = center.x + Math.sin(phi) * Math.cos(theta) * radius
      pos[i * 3 + 1] = center.y + Math.cos(phi) * radius
      pos[i * 3 + 2] = center.z + Math.sin(phi) * Math.sin(theta) * radius
      scratch.copy(ice)
      color[i * 3] = scratch.r
      color[i * 3 + 1] = scratch.g
      color[i * 3 + 2] = scratch.b
      size[i] = 1.3 + rng() * 1.6
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return geo
  }, [])
  const floorUniforms = useMemo(() => ({ uTime: { value: 0 }, uFade: { value: 0 } }), [])
  const bandUniforms = useMemo(() => ({ uFade: { value: 0 }, uPixelRatio: { value: 1 } }), [])
  const amberGeo = useMemo(() => new THREE.SphereGeometry(1.9, 64, 48), [])
  const amberAtmoGeo = useMemo(() => new THREE.SphereGeometry(2.06, 48, 32), [])
  const violetGeo = useMemo(() => new THREE.SphereGeometry(1.35, 64, 48), [])
  const violetAtmoGeo = useMemo(() => new THREE.SphereGeometry(1.47, 48, 32), [])
  const violetRingGeo = useMemo(() => new THREE.RingGeometry(1.85, 2.95, 128, 4), [])
  const miniGeo = useMemo(() => new THREE.SphereGeometry(1, 24, 18), [])
  const nebulaGeo = useMemo(() => {
    const rng = createRng(88011)
    const count = 1800
    const pos = new Float32Array(count * 3)
    const color = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const kernels = [
      [0, 0, 0],
      [2.4, 1.2, -1.6],
      [-2.1, -0.9, 1.8],
    ]
    const teal = new THREE.Color('#2cc4d8')
    const violet = new THREE.Color('#7b4ce6')
    const rose = new THREE.Color('#f29cb8')
    const scratch = new THREE.Color()
    const center = new THREE.Vector3(20, 6.5, -8)
    for (let i = 0; i < count; i++) {
      const kernel = kernels[i % 3] ?? kernels[0]
      const gx = (rng() + rng() + rng() - 1.5) / 1.5
      const gy = (rng() + rng() + rng() - 1.5) / 1.5
      const gz = (rng() + rng() + rng() - 1.5) / 1.5
      const len = Math.hypot(gx, gy, gz) || 1
      const radius = Math.min(5.8, len * 3.4)
      const x = (kernel[0] ?? 0) + (gx / len) * radius
      const y = (kernel[1] ?? 0) + (gy / len) * radius
      const z = (kernel[2] ?? 0) + (gz / len) * radius
      pos[i * 3] = center.x + x
      pos[i * 3 + 1] = center.y + y
      pos[i * 3 + 2] = center.z + z
      const dist = Math.hypot(x, y, z) / 5.8
      scratch.copy(teal).lerp(violet, Math.min(1, dist))
      if (dist < 0.35) scratch.lerp(rose, 0.55)
      color[i * 3] = scratch.r
      color[i * 3 + 1] = scratch.g
      color[i * 3 + 2] = scratch.b
      size[i] = 1.1 + rng() * 1.4
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return geo
  }, [])
  const birthGeo = useMemo(() => {
    const rng = createRng(88099)
    const count = 40
    const pos = new Float32Array(count * 3)
    const color = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const blue = new THREE.Color('#cfe4ff')
    const gold = new THREE.Color('#ffe6b8')
    const scratch = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const radius = Math.pow(rng(), 0.5) * 3.8
      const theta = rng() * Math.PI * 2
      const phi = Math.acos(2 * rng() - 1)
      pos[i * 3] = 20 + Math.sin(phi) * Math.cos(theta) * radius
      pos[i * 3 + 1] = 6.5 + Math.cos(phi) * radius
      pos[i * 3 + 2] = -8 + Math.sin(phi) * Math.sin(theta) * radius
      scratch.copy(rng() < 0.5 ? blue : gold)
      color[i * 3] = scratch.r
      color[i * 3 + 1] = scratch.g
      color[i * 3 + 2] = scratch.b
      size[i] = 1.8 + rng() * 1.2
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return geo
  }, [])
  const constellations = useMemo(() => {
    const lines = CONSTELLATIONS.map((spec) => buildConstellation(spec))
    const starCount = lines.reduce((sum, item) => sum + item.worlds.length, 0)
    const pos = new Float32Array(starCount * 3)
    const color = new Float32Array(starCount * 3)
    const size = new Float32Array(starCount)
    const scratch = new THREE.Color()
    let cursor = 0
    CONSTELLATIONS.forEach((spec, index) => {
      scratch.set(spec.color)
      for (const star of lines[index]?.worlds ?? []) {
        pos[cursor * 3] = star.x
        pos[cursor * 3 + 1] = star.y
        pos[cursor * 3 + 2] = star.z
        color[cursor * 3] = scratch.r
        color[cursor * 3 + 1] = scratch.g
        color[cursor * 3 + 2] = scratch.b
        size[cursor] = 2.4
        cursor += 1
      }
    })
    const stars = new THREE.BufferGeometry()
    stars.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    stars.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    stars.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    const materials = CONSTELLATIONS.map(
      (spec) =>
        new THREE.LineBasicMaterial({
          color: spec.color,
          transparent: true,
          fog: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0,
        }),
    )
    return { lines, stars, materials }
  }, [])

  useLayoutEffect(() => {
    const orient = (group: THREE.Group | null, look: [number, number, number], tilt: number, store: { current: THREE.Quaternion }) => {
      if (!group) return
      group.lookAt(look[0], look[1], look[2])
      group.rotateX(tilt)
      store.current.copy(group.quaternion)
    }
    orient(galaxy.current, [0, 1.6, 1.35], 1.02, galaxyBase)
    orient(leftGalaxy.current, [0, 1.6, 0], 0.92, leftBase)
    orient(zenithGalaxy.current, [0, 1.6, 0], 0.24, zenithBase)
  }, [])

  useEffect(() => {
    const geos = [
      planetGeo, atmoGeo, ringGeo, moonGeo, floorGeo, bandGeo, clusterGeo,
      frontGalaxyGeo, leftGalaxyGeo, zenithGalaxyGeo, frontCoreGeo, leftCoreGeo, zenithCoreGeo,
      amberGeo, amberAtmoGeo, violetGeo, violetAtmoGeo, violetRingGeo, miniGeo, nebulaGeo, birthGeo,
      constellations.stars, ...constellations.lines.map((item) => item.line),
    ]
    return () => {
      geos.forEach((geo) => geo.dispose())
      disposeMaterial(planetMat.current)
      disposeMaterial(atmoMat.current)
      disposeMaterial(ringMat.current)
      disposeMaterial(moonMat.current)
      disposeMaterial(starMat.current)
      disposeMaterial(coreMat.current)
      disposeMaterial(floorMat.current)
      disposeMaterial(bandMat.current)
      disposeMaterial(clusterMat.current)
      disposeMaterial(amberMat.current)
      disposeMaterial(amberAtmoMat.current)
      disposeMaterial(violetMat.current)
      disposeMaterial(violetAtmoMat.current)
      disposeMaterial(violetRingMat.current)
      disposeMaterial(nebulaMat.current)
      disposeMaterial(birthMat.current)
      disposeMaterial(constMat.current)
      miniMats.current.forEach((material) => disposeMaterial(material))
      constellations.materials.forEach((material) => material.dispose())
    }
  }, [planetGeo, atmoGeo, ringGeo, moonGeo, floorGeo, bandGeo, clusterGeo, frontGalaxyGeo, leftGalaxyGeo, zenithGalaxyGeo, frontCoreGeo, leftCoreGeo, zenithCoreGeo, amberGeo, amberAtmoGeo, violetGeo, violetAtmoGeo, violetRingGeo, miniGeo, nebulaGeo, birthGeo, constellations])

  useFrame(({ clock, gl }, delta) => {
    const fade = smoothstep(0.45, 0.95, galaxyMorph.value)
    const time = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    if (planetMat.current) {
      planetMat.current.uniforms.uFade.value = fade
      planetMat.current.uniforms.uTime.value = time
    }
    if (atmoMat.current) atmoMat.current.uniforms.uFade.value = fade
    if (ringMat.current) ringMat.current.uniforms.uFade.value = fade
    if (moonMat.current) {
      moonMat.current.uniforms.uFade.value = fade
      moonMat.current.uniforms.uTime.value = time
    }
    if (starMat.current) {
      starMat.current.uniforms.uFade.value = fade
      starMat.current.uniforms.uPixelRatio.value = gl.getPixelRatio()
    }
    if (coreMat.current) coreMat.current.uniforms.uFade.value = fade
    if (root.current) root.current.visible = fade > 0.002
    if (floorMat.current) {
      floorMat.current.uniforms.uFade.value = fade
      floorMat.current.uniforms.uTime.value = time
    }
    if (bandMat.current) {
      bandMat.current.uniforms.uFade.value = fade
      bandMat.current.uniforms.uPixelRatio.value = gl.getPixelRatio()
    }
    if (clusterMat.current && clusterMat.current !== bandMat.current) {
      clusterMat.current.uniforms.uFade.value = fade
      clusterMat.current.uniforms.uPixelRatio.value = gl.getPixelRatio()
    }
    if (amberMat.current) {
      amberMat.current.uniforms.uFade.value = fade
      amberMat.current.uniforms.uTime.value = time
    }
    if (amberAtmoMat.current) amberAtmoMat.current.uniforms.uFade.value = fade
    if (violetMat.current) {
      violetMat.current.uniforms.uFade.value = fade
      violetMat.current.uniforms.uTime.value = time
    }
    if (violetAtmoMat.current) violetAtmoMat.current.uniforms.uFade.value = fade
    if (violetRingMat.current) violetRingMat.current.uniforms.uFade.value = fade
    miniMats.current.forEach((material) => {
      if (material) material.uniforms.uFade.value = fade
    })
    if (nebulaMat.current) {
      nebulaMat.current.uniforms.uFade.value = fade
      nebulaMat.current.uniforms.uPixelRatio.value = gl.getPixelRatio()
    }
    if (birthMat.current) {
      birthMat.current.uniforms.uFade.value = fade
      birthMat.current.uniforms.uPixelRatio.value = gl.getPixelRatio()
    }
    if (constMat.current) {
      constMat.current.uniforms.uFade.value = fade
      constMat.current.uniforms.uPixelRatio.value = gl.getPixelRatio()
    }
    for (const material of constellations.materials) material.opacity = 0.22 * fade
    if (planetMesh.current) planetMesh.current.rotation.y += dt * 0.05
    if (ringMesh.current) ringMesh.current.rotation.z += dt * 0.04
    const disk = galaxy.current
    if (disk) {
      spin.current += dt * 0.035
      galaxySpin.current.setFromAxisAngle(Z_AXIS, spin.current)
      disk.quaternion.copy(galaxyBase.current).multiply(galaxySpin.current)
    }
    const zenith = zenithGalaxy.current
    if (zenith) {
      zenithAngle.current += dt * 0.018
      galaxySpin.current.setFromAxisAngle(Z_AXIS, zenithAngle.current)
      zenith.quaternion.copy(zenithBase.current).multiply(galaxySpin.current)
    }
    for (let i = 0; i < MINI_MOONS.length; i++) {
      const moon = MINI_MOONS[i]
      const mesh = miniMeshes.current[i]
      if (!moon || !mesh) continue
      const angle = time * moon.speed + moon.phase
      const c = Math.cos(angle) * moon.orbitRadius
      const s = Math.sin(angle) * moon.orbitRadius
      mesh.position.set(moon.center[0] + c, moon.center[1] - s * Math.sin(moon.tiltX), moon.center[2] + s * Math.cos(moon.tiltX))
    }
  })

  return (
    <group ref={root} visible={false}>
      <group position={PLANET_POSITION}>
        <mesh ref={planetMesh} dispose={null} renderOrder={3} raycast={() => null}>
          <primitive object={planetGeo} attach="geometry" />
          <shaderMaterial
            ref={planetMat}
            dispose={null}
            vertexShader={PLANET_VERT}
            fragmentShader={PLANET_FRAG}
            uniforms={planetUniforms}
            transparent
            depthWrite
            fog={false}
          />
        </mesh>
        <mesh dispose={null} renderOrder={5} raycast={() => null}>
          <primitive object={atmoGeo} attach="geometry" />
          <shaderMaterial
            ref={atmoMat}
            dispose={null}
            vertexShader={ATMO_VERT}
            fragmentShader={ATMO_FRAG}
            uniforms={atmoUniforms}
            transparent
            depthWrite={false}
            side={THREE.BackSide}
            blending={THREE.AdditiveBlending}
            fog={false}
          />
        </mesh>
        <group rotation={[1.18, 0.42, 0.2]}>
          <mesh ref={ringMesh} dispose={null} renderOrder={4} raycast={() => null}>
            <primitive object={ringGeo} attach="geometry" />
            <shaderMaterial
              ref={ringMat}
              dispose={null}
              vertexShader={RING_VERT}
              fragmentShader={RING_FRAG}
              uniforms={ringUniforms}
              transparent
              depthWrite={false}
              side={THREE.DoubleSide}
              fog={false}
            />
          </mesh>
        </group>
      </group>

      <group ref={galaxy} position={[13.2, 6.5, -46]}>
        <points dispose={null} geometry={frontGalaxyGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
          <shaderMaterial ref={starMat} dispose={null} vertexShader={STAR_VERT} fragmentShader={STAR_FRAG} uniforms={starUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </points>
        <mesh dispose={null} renderOrder={3} raycast={() => null}>
          <primitive object={frontCoreGeo} attach="geometry" />
          <shaderMaterial ref={coreMat} dispose={null} vertexShader={CORE_VERT} fragmentShader={CORE_FRAG} uniforms={coreUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      </group>
      <group ref={leftGalaxy} position={[-34, 5.5, 8]}>
        <points dispose={null} geometry={leftGalaxyGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
          <shaderMaterial vertexShader={STAR_VERT} fragmentShader={STAR_FRAG} uniforms={starUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </points>
        <mesh dispose={null} renderOrder={3} raycast={() => null}>
          <primitive object={leftCoreGeo} attach="geometry" />
          <shaderMaterial vertexShader={CORE_VERT} fragmentShader={CORE_FRAG} uniforms={coreUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      </group>
      <group ref={zenithGalaxy} position={[-6, 30, -10]}>
        <points dispose={null} geometry={zenithGalaxyGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
          <shaderMaterial vertexShader={STAR_VERT} fragmentShader={STAR_FRAG} uniforms={starUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </points>
        <mesh dispose={null} renderOrder={3} raycast={() => null}>
          <primitive object={zenithCoreGeo} attach="geometry" />
          <shaderMaterial vertexShader={CORE_VERT} fragmentShader={CORE_FRAG} uniforms={coreUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      </group>

      <group position={[25, 4.2, 8]}>
        <mesh dispose={null} renderOrder={3} raycast={() => null}>
          <primitive object={amberGeo} attach="geometry" />
          <shaderMaterial ref={amberMat} dispose={null} vertexShader={PLANET_VERT} fragmentShader={AMBER_FRAG} uniforms={amberUniforms} transparent depthWrite fog={false} />
        </mesh>
        <mesh dispose={null} renderOrder={5} raycast={() => null}>
          <primitive object={amberAtmoGeo} attach="geometry" />
          <shaderMaterial ref={amberAtmoMat} dispose={null} vertexShader={ATMO_VERT} fragmentShader={AMBER_ATMO_FRAG} uniforms={amberAtmoUniforms} transparent depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      </group>

      <group position={[-24, 11.5, 20]}>
        <mesh dispose={null} renderOrder={3} raycast={() => null}>
          <primitive object={violetGeo} attach="geometry" />
          <shaderMaterial ref={violetMat} dispose={null} vertexShader={PLANET_VERT} fragmentShader={VIOLET_FRAG} uniforms={violetUniforms} transparent depthWrite fog={false} />
        </mesh>
        <mesh dispose={null} renderOrder={5} raycast={() => null}>
          <primitive object={violetAtmoGeo} attach="geometry" />
          <shaderMaterial ref={violetAtmoMat} dispose={null} vertexShader={ATMO_VERT} fragmentShader={VIOLET_ATMO_FRAG} uniforms={violetAtmoUniforms} transparent depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
        <mesh rotation={[1.18, 0.35, -0.42]} dispose={null} renderOrder={4} raycast={() => null}>
          <primitive object={violetRingGeo} attach="geometry" />
          <shaderMaterial ref={violetRingMat} dispose={null} vertexShader={RING_VERT} fragmentShader={RING_FRAG} uniforms={violetRingUniforms} transparent depthWrite={false} side={THREE.DoubleSide} fog={false} />
        </mesh>
      </group>

      {MINI_MOONS.map((moon, index) => (
        <mesh
          key={moon.color + index}
          ref={(node) => {
            miniMeshes.current[index] = node
          }}
          scale={moon.radius}
          dispose={null}
          renderOrder={3}
          raycast={() => null}
        >
          <primitive object={miniGeo} attach="geometry" />
          <shaderMaterial
            ref={(node) => {
              miniMats.current[index] = node
            }}
            dispose={null}
            vertexShader={PLANET_VERT}
            fragmentShader={MINI_MOON_FRAG}
            uniforms={miniUniforms[index]}
            transparent
            depthWrite
            fog={false}
          />
        </mesh>
      ))}

      <points dispose={null} geometry={nebulaGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
        <shaderMaterial ref={nebulaMat} dispose={null} vertexShader={NEBULA_VERT} fragmentShader={NEBULA_FRAG} uniforms={nebulaUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>
      <points dispose={null} geometry={birthGeo} frustumCulled={false} renderOrder={4} raycast={() => null}>
        <shaderMaterial ref={birthMat} dispose={null} vertexShader={BIRTH_VERT} fragmentShader={BIRTH_FRAG} uniforms={birthUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>

      {constellations.lines.map((item, index) => (
        <lineSegments key={CONSTELLATIONS[index]?.color ?? index} dispose={null} geometry={item.line} frustumCulled={false} renderOrder={3} raycast={() => null}>
          <primitive object={constellations.materials[index]} attach="material" />
        </lineSegments>
      ))}
      <points dispose={null} geometry={constellations.stars} frustumCulled={false} renderOrder={4} raycast={() => null}>
        <shaderMaterial ref={constMat} dispose={null} vertexShader={CONST_VERT} fragmentShader={CONST_FRAG} uniforms={constUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>

      <mesh position={[0, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]} dispose={null} renderOrder={2} raycast={() => null}>
        <primitive object={floorGeo} attach="geometry" />
        <shaderMaterial
          ref={floorMat}
          dispose={null}
          vertexShader={FLOOR_VERT}
          fragmentShader={FLOOR_FRAG}
          uniforms={floorUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </mesh>

      <points dispose={null} geometry={bandGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
        <shaderMaterial
          ref={bandMat}
          dispose={null}
          vertexShader={BAND_VERT}
          fragmentShader={BAND_FRAG}
          uniforms={bandUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </points>
      <points dispose={null} geometry={clusterGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
        <shaderMaterial
          ref={clusterMat}
          vertexShader={BAND_VERT}
          fragmentShader={BAND_FRAG}
          uniforms={bandUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
          dispose={null}
        />
      </points>

      <mesh position={[1.5, 5.2, 34]} dispose={null} renderOrder={3} raycast={() => null}>
        <primitive object={moonGeo} attach="geometry" />
        <shaderMaterial
          ref={moonMat}
          dispose={null}
          vertexShader={MOON_VERT}
          fragmentShader={MOON_FRAG}
          uniforms={moonUniforms}
          transparent
          depthWrite
          fog={false}
        />
      </mesh>
    </group>
  )
}
