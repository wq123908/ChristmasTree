import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng } from '../textures/canvasKit'
import { galaxyMorph } from './galaxyState'

/** 后方伴星保持原来的月牙方向 */
const MOON_LIGHT_DIR = new THREE.Vector3(0.75, 0.45, 0.48).normalize()
/** 左侧巨行星侧逆光：大半夜面，只留右侧一条月牙 */
const PLANET_LIGHT_DIR = new THREE.Vector3(0.84, 0.34, -0.52).normalize()
const PLANET_POSITION: [number, number, number] = [-13.5, 5.6, -40]
const PLANET_POS = new THREE.Vector3(...PLANET_POSITION)
const PLANET_RADIUS = 2.35
const GALAXY_COUNT = 3200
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
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vLocal;

  void main() {
    float r = length(vLocal);
    float t = clamp((r - 3.25) / (6.2 - 3.25), 0.0, 1.0);
    float ang = atan(vLocal.y, vLocal.x);
    float rings = 0.78 + 0.22 * sin(t * 150.0 + sin(ang * 3.0) * 0.35);
    float belts = 0.8 + 0.2 * sin(t * 28.0 + 0.7);
    float cassini = smoothstep(0.02, 0.0, abs(t - 0.46) - 0.014);
    float gap = smoothstep(0.012, 0.0, abs(t - 0.74) - 0.008);
    float mottling = 0.9 + 0.1 * sin(ang * 22.0 + t * 36.0);
    float ice = rings * belts * mottling * (1.0 - cassini) * (1.0 - gap * 0.85);
    vec3 iceCol = mix(vec3(0.62, 0.74, 0.94), vec3(0.93, 0.84, 0.68), belts);
    iceCol = mix(iceCol, vec3(0.55, 0.62, 0.78), smoothstep(0.75, 1.0, t));

    vec3 L = normalize(uLight);
    float facing = abs(dot(normalize(vNormal), L));
    float lit = 0.55 + 0.45 * smoothstep(0.0, 0.55, facing);
    vec3 oc = vWorld - uPlanetCenter;
    float tHit = -dot(oc, L);
    float impact = length(oc + L * tHit);
    float shadow = smoothstep(0.0, 0.5, tHit) * (1.0 - smoothstep(uPlanetRadius * 0.8, uPlanetRadius * 1.18, impact));

    vec3 color = iceCol * ice * mix(0.4, 1.0, lit);
    color = mix(color, vec3(0.02, 0.03, 0.05), shadow);
    float alpha = ice * (0.24 + 0.34 * lit) * uFade;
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
    if (a < 0.02) discard;
    vec3 col = vec3(1.0, 0.91, 0.74) * body + vec3(0.66, 0.76, 1.0) * wisp;
    gl_FragColor = vec4(col, a);
  }
`

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function disposeMaterial(material: THREE.Material | null) {
  material?.dispose()
}

/** 星河态远处的行星、旋涡星系与月牙伴星。居家态整组不绘制。 */
export function CosmicWonders() {
  const root = useRef<THREE.Group>(null)
  const planetMesh = useRef<THREE.Mesh>(null)
  const ringMesh = useRef<THREE.Mesh>(null)
  const galaxy = useRef<THREE.Group>(null)
  const planetMat = useRef<THREE.ShaderMaterial>(null)
  const atmoMat = useRef<THREE.ShaderMaterial>(null)
  const ringMat = useRef<THREE.ShaderMaterial>(null)
  const moonMat = useRef<THREE.ShaderMaterial>(null)
  const starMat = useRef<THREE.ShaderMaterial>(null)
  const coreMat = useRef<THREE.ShaderMaterial>(null)
  const galaxyBase = useRef(new THREE.Quaternion())
  const galaxySpin = useRef(new THREE.Quaternion())
  const spin = useRef(0)

  const planetGeo = useMemo(() => new THREE.SphereGeometry(PLANET_RADIUS, 64, 48), [])
  const atmoGeo = useMemo(() => new THREE.SphereGeometry(2.55, 48, 32), [])
  const ringGeo = useMemo(() => new THREE.RingGeometry(3.25, 6.2, 160, 6), [])
  const moonGeo = useMemo(() => new THREE.SphereGeometry(2.4, 64, 48), [])
  const coreGeo = useMemo(() => new THREE.CircleGeometry(2.5, 48), [])

  const galaxyGeo = useMemo(() => {
    const rng = createRng(44107)
    const pos = new Float32Array(GALAXY_COUNT * 3)
    const color = new Float32Array(GALAXY_COUNT * 3)
    const size = new Float32Array(GALAXY_COUNT)
    const scratch = new THREE.Color()
    const gold = new THREE.Color('#fff3d4')
    const white = new THREE.Color('#fffaf2')
    const ice = new THREE.Color('#9ecbff')
    const violet = new THREE.Color('#b7a0e8')
    const rose = new THREE.Color('#e7a0b8')
    for (let i = 0; i < GALAXY_COUNT; i++) {
      const arm = i & 1
      const u = rng()
      const radius = u < 0.2 ? rng() * 0.55 : 0.32 + Math.pow(rng(), 0.62) * 3.7
      const angle = Math.log(1 + radius * 1.65) * 2.35 + arm * Math.PI + (rng() - 0.5) * 0.42
      const spread = (rng() - 0.5) * (0.16 + radius * 0.34)
      pos[i * 3] = Math.cos(angle) * radius + Math.cos(angle + Math.PI / 2) * spread
      pos[i * 3 + 1] = Math.sin(angle) * radius + Math.sin(angle + Math.PI / 2) * spread
      pos[i * 3 + 2] = (rng() - 0.5) * (0.04 + radius * 0.025)
      if (radius < 0.7) scratch.copy(gold).lerp(white, 1 - radius / 0.7)
      else if (rng() < 0.07 && radius > 1.7) scratch.copy(rose)
      else scratch.copy(arm ? ice : violet).lerp(gold, Math.exp(-radius * 0.32) * 0.45)
      color[i * 3] = scratch.r
      color[i * 3 + 1] = scratch.g
      color[i * 3 + 2] = scratch.b
      size[i] = radius < 0.6 ? 2.8 + rng() * 1.6 : 1.45 + rng() * 1.5
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return geo
  }, [])

  const planetUniforms = useMemo(() => ({ uLight: { value: PLANET_LIGHT_DIR }, uFade: { value: 0 }, uTime: { value: 0 } }), [])
  const atmoUniforms = useMemo(() => ({ uFade: { value: 0 } }), [])
  const ringUniforms = useMemo(
    () => ({
      uLight: { value: PLANET_LIGHT_DIR },
      uPlanetCenter: { value: PLANET_POS.clone() },
      uPlanetRadius: { value: PLANET_RADIUS },
      uFade: { value: 0 },
    }),
    [],
  )
  const moonUniforms = useMemo(() => ({ uLight: { value: MOON_LIGHT_DIR }, uFade: { value: 0 }, uTime: { value: 0 } }), [])
  const starUniforms = useMemo(() => ({ uFade: { value: 0 }, uPixelRatio: { value: 1 } }), [])
  const coreUniforms = useMemo(() => ({ uFade: { value: 0 } }), [])

  useLayoutEffect(() => {
    const group = galaxy.current
    if (!group) return
    group.lookAt(0, 1.6, 1.35)
    group.rotateX(1.02)
    galaxyBase.current.copy(group.quaternion)
  }, [])

  useEffect(() => {
    const geos = [planetGeo, atmoGeo, ringGeo, moonGeo, coreGeo, galaxyGeo]
    return () => {
      geos.forEach((geo) => geo.dispose())
      disposeMaterial(planetMat.current)
      disposeMaterial(atmoMat.current)
      disposeMaterial(ringMat.current)
      disposeMaterial(moonMat.current)
      disposeMaterial(starMat.current)
      disposeMaterial(coreMat.current)
    }
  }, [planetGeo, atmoGeo, ringGeo, moonGeo, coreGeo, galaxyGeo])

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
    if (planetMesh.current) planetMesh.current.rotation.y += dt * 0.05
    if (ringMesh.current) ringMesh.current.rotation.z += dt * 0.04
    const disk = galaxy.current
    if (disk) {
      spin.current += dt * 0.035
      galaxySpin.current.setFromAxisAngle(Z_AXIS, spin.current)
      disk.quaternion.copy(galaxyBase.current).multiply(galaxySpin.current)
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

      <group ref={galaxy} position={[15.5, 6.8, -46]} scale={1.55}>
        <points dispose={null} geometry={galaxyGeo} frustumCulled={false} renderOrder={3} raycast={() => null}>
          <shaderMaterial
            ref={starMat}
            dispose={null}
            vertexShader={STAR_VERT}
            fragmentShader={STAR_FRAG}
            uniforms={starUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
          />
        </points>
        <mesh dispose={null} renderOrder={3} raycast={() => null}>
          <primitive object={coreGeo} attach="geometry" />
          <shaderMaterial
            ref={coreMat}
            dispose={null}
            vertexShader={CORE_VERT}
            fragmentShader={CORE_FRAG}
            uniforms={coreUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
          />
        </mesh>
      </group>

      <mesh position={[20, 4.5, 24]} dispose={null} renderOrder={3} raycast={() => null}>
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
