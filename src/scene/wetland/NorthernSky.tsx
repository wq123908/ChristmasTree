import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { createRng } from '../../textures/canvasKit'
import { trip as lake } from '../voyages/trip'

// 天球、极光和水面使用同一张无缝噪声图，不依赖外部图片或模型。
export function nightNoise() {
  const random = createRng(20191225)
  const pixels = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.floor(random() * 256)
  const texture = new T.DataTexture(pixels, 256, 256)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const DOME = /* glsl */ `
  varying vec3 vRay;
  void main() {
    vRay = position;
    vec4 clip = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.);
    gl_Position = clip.xyww;
  }
`

const NIGHT = /* glsl */ `
  varying vec3 vRay;
  uniform sampler2D uNoise;
  uniform float uTime;
  float grain(vec2 p) {
    vec2 f = fract(p);
    return texture2D(uNoise, (floor(p) + f*f*(3.-2.*f) + .5) / 256.).r;
  }
  float mist(vec2 p) {
    mat2 m = mat2(1.73, 1.13, -1.13, 1.73);
    float a = grain(p) * .5;
    p = m*p;
    a += grain(p)*.26;
    p = m*p;
    a += grain(p)*.14;
    return a + grain(m*p)*.10;
  }
  void main() {
    vec3 d = normalize(vRay);
    float h = max(d.y, 0.);
    vec3 moon = normalize(vec3(-.45,.34,-.82));
    float r = length(d - moon);
    vec3 sky = mix(vec3(.0018, .004, .019), vec3(.027, .093, .18), exp(-h*5.));
    sky += vec3(.125,.07,.085)*exp(-h*14.) * (.5 + .5*max(0.,-d.z));
    // 银蓝薄云在雪峰后缓慢掠过，天顶有一道淡淡的尘埃带。
    vec2 p = d.xz / (.23 + h) * vec2(2.5,6.) + uTime * vec2(.014,.006);
    float cloud = mist(p);
    float wisp = mist(p*vec2(1.4,4.5) + cloud*2.);
    sky += vec3(.032,.048,.087)*smoothstep(.42,.83,wisp*.5+cloud*.5)*exp(-h*3.);
    float milky = dot(d, normalize(vec3(.87,-.46,.17)));
    float dust = mist((d.xy + .48*d.z)*18.);
    sky += vec3(.032,.036,.081)*exp(-54.*pow(abs(milky+.16*(dust-.5)),2.))*dust*dust;
    vec3 glow = vec3(.65,.87,1.);
    sky += glow*(.14*exp(-r*9.) + .49*exp(-r*48.) + .05*exp(-r*r*8.));
    // 月面有明暗交界、月海与外缘光。
    vec2 q = vec2(dot(d, normalize(cross(moon,vec3(0.,1.,0.)))),
      dot(d,normalize(cross(cross(moon,vec3(0.,1.,0.)),moon)))) / .028;
    float terminator = sqrt(max(0.,1.-dot(q,q))) * .48 - .76*q.x + .38*q.y;
    float rim = smoothstep(-.04,.04,terminator);
    vec3 rock = vec3(.10,.155,.25) + rim*vec3(2.45,2.58,2.62)*(.37+mist(q*5.));
    sky = mix(sky, rock, 1.-smoothstep(.0273,.0288,r));
    gl_FragColor = vec4(sky,1.);
  }
`

// 将三幅极光帘沿天球折叠。掠视处多层光自然叠加，帘底细褶和上方射线同向漂动。
const VEIL_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec3 vFold;
  varying float vIntensity;
  void main() {
    float a = position.x;
    float v = position.y;
    float band = position.z;
    float clock = uTime * .108;
    float t = a + 1.61*band;
    float crest = sin(3.*t - clock + .3);
    float crease = 8.*t + 1.3*crest + clock;
    float curl = 15.*t + 1.1*sin(crease) - 1.6*clock;
    float wave = .105*sin(5.*t+.6*crest+clock) + .055*sin(crease) + .021*sin(curl);
    float azimuth = a + wave + .008*sin(33.*t + curl*.5 + clock) + .045*v*sin(4.*t+clock);
    float base = .226 + .068*crest + .037*sin(crease-.9) + .017*cos(curl) + .034*cos(2.*t+.6);
    base += band*.124 + band*band*.034 + .058*sin(t - clock*.26);
    float h = base + (v-.15)*(.45+.17*band + .09*sin(t*4.+clock));
    vec3 direction = vec3(sin(azimuth)*cos(h), sin(h), -cos(azimuth)*cos(h));
    vec4 clip = projectionMatrix * viewMatrix * vec4(cameraPosition + direction*150.,1.);
    gl_Position = clip.xyww;
    vFold = vec3(t/6.2831853, v, band);
    vIntensity = (.78 + .22*cos(crease) + .17*sin(t*2. - 1.6*clock)) *
      (1. - .30*band) * (.68 + .32*cos(t*3.-.24*clock));
  }
`
const VEIL_FRAGMENT = /* glsl */ `
  uniform float uTime, uPulse;
  uniform sampler2D uNoise;
  varying vec3 vFold;
  varying float vIntensity;
  void main() {
    float a = vFold.x;
    float h = vFold.y;
    float b = vFold.z;
    float x = a + .0018*uTime;
    float drift = .025*uTime + .12*b;
    float fine = texture2D(uNoise, vec2(6.*x,.19+drift*.1)).r;
    float folds = texture2D(uNoise, vec2(2.*x,.6+drift*.25)).g;
    float broad = texture2D(uNoise, vec2(x,.81+drift*.17)).b;
    float glow = exp(-abs(h-.20)*6.);
    float ray = smoothstep(.07,.225,h)*(1.-smoothstep(.22,.98,h)) *
      (.26 + .5*folds + .34*fine + .34*broad);
    float fringe = smoothstep(.09,.16,h) * exp(-max(h-.16,0.)*9.);
    float energy = (.18*glow + ray*.51 + .44*fringe) * vIntensity;
    energy *= smoothstep(.0,.14,h)*(1.-smoothstep(.7,1.,h));
    float hue = .5+.5*sin(18.84956*a + b*1.7 + uTime*.13 + folds*.34);
    vec3 green = mix(vec3(.016,.46,.71), vec3(.038,.94,.46), hue);
    vec3 veil = mix(green, vec3(.35,.082,.66), smoothstep(.23,.88,h+.09*b));
    veil += vec3(.38,.055,.19) * exp(-abs(h-.117)*52.);
    float age = max(0.,uTime-uPulse);
    float surge = exp(-age*.62)*smoothstep(.0,.38,age);
    float flow = .82 + .18*sin(37.6991*a - uTime*.7);
    vec3 light = veil*energy*(flow + surge*1.4);
    gl_FragColor = vec4(light,1.);
  }
`

function curtains() {
  const count = 1024, rows = 6
  const p: number[] = [], indices: number[] = []
  for (let band = 0; band < 3; band++) {
    for (let x = 0; x <= count; x++) {
      for (let y = 0; y <= rows; y++) {
        const k = p.length/3
        p.push((x / count - .5)*Math.PI*2, y / rows, band)
        if (y < rows && x < count) indices.push(k, k+1, k+rows+1, k+1, k+rows+2, k+rows+1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setIndex(indices)
  return geo
}

const STARS_VERTEX = /* glsl */ `
  uniform float uTime, uPixels;
  attribute vec2 aLight;
  varying vec3 vColor;
  void main() {
    vec4 clip = projectionMatrix * viewMatrix * vec4(cameraPosition + position*150.,1.);
    gl_Position = clip.xyww;
    float f = aLight.x;
    float area = max(.5, uPixels);
    gl_PointSize = clamp((1.5 + f*4.)*area,1.,8.);
    float twinkle = .8 + .2*sin(uTime*(1.+aLight.y) + position.z*237.);
    float lunar = smoothstep(.03,.14,distance(position,normalize(vec3(-.45,.34,-.82))));
    vColor = mix(vec3(.48,.74,1.), vec3(1.,.79,.58), aLight.y*aLight.y)
      * (.22+f*3.1)*twinkle*lunar*smoothstep(.035,.24,position.y);
  }
`
const STARS_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 q = gl_PointCoord-.5;
    float r2 = dot(q,q);
    gl_FragColor = vec4(vColor*(exp(-46.*r2) + .08*exp(-12.*r2)),1.);
  }
`

function stars() {
  const rng = createRng(1225)
  const p: number[] = [], light: number[] = []
  for (let i=0; i<16500; i++) {
    const a = rng()*Math.PI*2, y = rng(), r = Math.sqrt(1-y*y)
    p.push(r*Math.sin(a), y, r*Math.cos(a))
    light.push(rng()**10, rng())
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('aLight', new T.Float32BufferAttribute(light, 2))
  return geo
}

const light = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }
export function NorthernSky({ noise }: { noise: T.Texture }) {
  const veil = useMemo(curtains, [])
  const stellar = useMemo(stars, [])
  const dpr = useThree((s) => s.viewport.dpr)
  const dome = useRef<T.ShaderMaterial>(null)
  const lights = useRef<T.ShaderMaterial>(null)
  const folds = useRef<T.ShaderMaterial>(null)
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uNoise: { value: noise }, uPulse: { value: -100 }, uPixels: { value: 1 },
  }), [noise])
  useEffect(() => () => { veil.dispose(); stellar.dispose() }, [veil, stellar])
  useFrame(({ size }) => {
    for (const ref of [dome, lights, folds]) {
      if (!ref.current) continue
      const values = ref.current.uniforms
      values.uTime.value = lake.time
      values.uPulse.value = lake.pulse
      values.uPixels.value = Math.min(1.55, dpr * size.height / 890)
    }
  })
  return (
    <>
      <mesh frustumCulled={false} renderOrder={-50}>
        <sphereGeometry args={[160, 48, 32]} />
        <shaderMaterial ref={dome} side={T.BackSide} depthWrite={false} uniforms={uniforms} vertexShader={DOME} fragmentShader={NIGHT} />
      </mesh>
      <points geometry={stellar} frustumCulled={false} renderOrder={-40}>
        <shaderMaterial ref={lights} {...light} vertexShader={STARS_VERTEX} fragmentShader={STARS_FRAGMENT} uniforms={uniforms} />
      </points>
      <mesh geometry={veil} frustumCulled={false} renderOrder={-39}>
        <shaderMaterial ref={folds} {...light} vertexShader={VEIL_VERTEX} fragmentShader={VEIL_FRAGMENT}
          side={T.DoubleSide} forceSinglePass uniforms={uniforms} />
      </mesh>
    </>
  )
}
