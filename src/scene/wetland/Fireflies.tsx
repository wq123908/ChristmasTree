import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { createRng } from '../../textures/canvasKit'
import { trip as lake } from '../voyages/trip'

// 零星的萤火藏在草丛上方。点亮小船后，水面升起的另一群萤火短暂连成心形。
const VERT = /* glsl */ `
  uniform float uTime, uHeart, uScale;
  uniform vec3 uCenter, uRight, uUp;
  attribute vec3 aMotion;
  varying vec3 vLight;
  void main() {
    float seed = aMotion.x;
    float t = uTime*(.56+.4*aMotion.y) + seed*52.;
    vec3 p = position;
    float brightness = .12 + .88*pow(.5+.5*cos(t*1.9 + sin(t)),3.);
    vec3 color = mix(vec3(.2,1.,.86),vec3(1.,.64,.14),smoothstep(.14,.36,seed));
    if (aMotion.z < .0) {
      p += vec3(.29*sin(t), .14*sin(t*1.7), .31*cos(t*.73));
    } else {
      float age = uTime-uHeart-.63*seed;
      if (age < .0 || age > 5.6) {
        gl_Position = vec4(2.,2.,2.,1.);
        gl_PointSize = 0.;
        vLight = vec3(0.);
        return;
      }
      float k = smoothstep(0.,1.6,age);
      float fall = smoothstep(2.55,5.6,age);
      float angle = 6.283185*aMotion.z + .15*age;
      float s = sin(angle);
      vec2 shape = vec2(16.*s*s*s, 13.*cos(angle)-5.*cos(2.*angle)-2.*cos(3.*angle)-cos(4.*angle))*.069;
      vec3 side = vec3(uRight.z,0.,-uRight.x);
      vec3 start = uCenter + uRight*(seed-.5)*4.;
      start.y = .05;
      p = mix(start,uCenter+uRight*shape.x+uUp*shape.y,k);
      p += side*(aMotion.y-.5)*(.15 + 1.7*(1.-k));
      p += vec3(sin(t),cos(t),cos(t*.7))*(.017+.048*seed+.85*fall);
      p.y += fall*1.9;
      brightness = (.38+.62*brightness)*smoothstep(.0,.55,age)*(1.-fall);
      color = mix(vec3(1.,.52,.18),vec3(1.,.95,.7),seed);
    }
    vec4 mv = viewMatrix * vec4(p,1.);
    float z = -mv.z;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uScale * (4.5+6.*aMotion.y)*5./max(1.,z),1.4,19.);
    vLight = color * brightness * smoothstep(.45,1.4,z);
  }
`
const FRAG = /* glsl */ `
  varying vec3 vLight;
  void main() {
    vec2 q = gl_PointCoord-.5;
    float r = dot(q,q);
    gl_FragColor = vec4(vLight*(3.8*exp(-162.*r)+.21*exp(-19.*r)),1.);
  }
`

function swarm() {
  const rand = createRng(12252019)
  const p: number[] = [], motion: number[] = []
  for (let i=0; i<1350; i++) {
    const a = rand()*2*Math.PI
    const r = Math.sqrt(rand())*14
    p.push(Math.cos(a)*r, .21 + rand()**2 * 1.76, Math.sin(a)*r)
    motion.push(rand(), rand(), i < 530 ? -1 : (i-530)/820)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('aMotion', new T.Float32BufferAttribute(motion, 3))
  return geo
}

export function Fireflies() {
  const mat = useRef<T.ShaderMaterial>(null)
  const geo = useMemo(swarm, [])
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uHeart: { value: -100 }, uCenter: { value: lake.center },
    uRight: { value: lake.right }, uUp: { value: lake.up }, uScale: { value: 1 },
  }), [])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(({ gl, size }) => {
    if (!mat.current) return
    const u = mat.current.uniforms
    u.uTime.value = lake.time
    u.uHeart.value = lake.heart
    u.uScale.value = Math.min(1.45, gl.getPixelRatio()*size.height/890)
  })
  return (
    <points geometry={geo} frustumCulled={false} renderOrder={5}>
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={VERT} fragmentShader={FRAG}
        transparent blending={T.AdditiveBlending} depthWrite={false} />
    </points>
  )
}
