import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { trip as lake } from '../voyages/trip'

const VERT = /* glsl */ `
  varying vec3 vWorld;
  varying vec4 vClip;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.)).xyz;
    vClip = projectionMatrix * viewMatrix * vec4(vWorld,1.);
    gl_Position = vClip;
  }
`
const FRAG = /* glsl */ `
  uniform sampler2D uMirror, uNoise;
  uniform float uTime;
  uniform vec4 uRings[6];
  varying vec3 vWorld;
  varying vec4 vClip;

  vec2 breeze(vec2 p) {
    vec2 t = vec2(.12, -.19)*uTime;
    vec2 offset = texture2D(uNoise, (p*vec2(.8,3.) + t)/256.).xy-.5;
    offset += .53 * (texture2D(uNoise, (p*vec2(2.1,10.2) - 1.8*t + offset)/256.).yz-.5);
    offset += .24 * (texture2D(uNoise, (p*vec2(8.4,28.4) + 3.1*t)/256.).zw-.5);
    return offset;
  }
  void main() {
    vec2 p = vWorld.xz;
    vec3 view = normalize(cameraPosition-vWorld);
    float dist = distance(p,cameraPosition.xz);
    vec2 wind = breeze(p);
    vec2 slope = vec2(0.);
    float crest = 0.;
    for (int i=0; i<6; i++) {
      vec4 wave = uRings[i];
      float age = uTime-wave.z;
      if (age > 4.5 || age < 0.) continue;
      vec2 offset = p-wave.xy;
      float r = length(offset);
      float phase = r - age*1.32;
      float amplitude = wave.w * exp(-.92*age - 5.*phase*phase) * smoothstep(0.,.14,age);
      float band = cos(phase*34.);
      slope += offset/max(r,.01)*amplitude*band;
      crest += amplitude*pow(max(0.,band),4.);
    }
    // 倒置相机位于水下；纵向翻转后，倒影与物体在水线严丝合缝。
    vec2 uv = .5 + vec2(.48,-.48)*vClip.xy/vClip.w;
    vec2 normal = (viewMatrix * vec4(vec3(slope.x,0.,slope.y),0.)).xz;
    float detail = 1./(1.+dist*.028);
    uv += wind*vec2(.008,.026)*detail + vec2(normal.x,-normal.y)*.029;
    vec3 color = texture2D(uMirror,uv).rgb;
    float fresnel = pow(max(0.,1.-view.y),3.);
    vec3 depth = mix(vec3(.002,.017,.028),vec3(.003,.033,.044),wind.y+.5);
    color *= mix(vec3(.29,.45,.52),vec3(.86,.93,.98),sqrt(fresnel));
    color += depth*(1.-fresnel);
    // 月下碎银与指尖触碰时的生物荧光。
    vec3 moon = normalize(vec3(-.45,.34,-.82));
    vec3 facet = normalize(vec3(wind.x*.075 + .09*slope.x, 1., wind.y*.135 + .09*slope.y));
    float glint = max(0.,dot(reflect(-view,facet),moon));
    color += vec3(.9,1.09,1.33)*(.17*pow(glint,450.) + .92*pow(glint,4200.));
    color += vec3(.15,1.65,2.15)*crest*(.69+wind.y*.35);
    gl_FragColor = vec4(color,1.);
  }
`

/** 正视野保持原分辨率，倒影使用稍大的视角，给波纹折射的采样留出边界。 */
export function reflectCamera(camera: T.PerspectiveCamera, mirror: T.PerspectiveCamera) {
  mirror.position.copy(camera.position)
  mirror.position.y *= -1
  mirror.quaternion.set(-camera.quaternion.x, camera.quaternion.y, -camera.quaternion.z, camera.quaternion.w)
  mirror.projectionMatrix.copy(camera.projectionMatrix)
  mirror.projectionMatrix.elements[0] *= .96
  mirror.projectionMatrix.elements[5] *= .96
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
  mirror.updateMatrixWorld()
}

type LakeProps = { world: RefObject<T.Scene | null>; noise: T.Texture; active: boolean }
export function MirrorLake({ world, noise, active }: LakeProps) {
  const water = useRef<T.ShaderMaterial>(null)
  const mirror = useMemo(() => new T.PerspectiveCamera(60, 1, .08, 220), [])
  const target = useMemo(() => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }), [])
  const uniforms = useMemo(() => ({
    uNoise: { value: noise }, uMirror: { value: target.texture },
    uRings: { value: lake.rings }, uTime: { value: 0 },
  }), [noise, target])
  const quality = useAmbienceStore((s) => s.quality)
  useEffect(() => () => target.dispose(), [target])

  useFrame(({ camera, gl, size }) => {
    const scene = world.current
    if (!active || !scene || !water.current || !(camera instanceof T.PerspectiveCamera)) return
    water.current.uniforms.uTime.value = lake.time
    const maxWidth = quality === 'smooth' ? 640 : quality === 'fine' ? 1440 : 960
    const ratio = Math.min(gl.getPixelRatio()*.75, maxWidth/Math.max(1,size.width,size.height))
    target.setSize(Math.max(1,Math.round(size.width*ratio)), Math.max(1,Math.round(size.height*ratio)))
    reflectCamera(camera, mirror)
    // 独立子场景只包含水线以上的景物，绝不会把湖面本身或家里的物件画进反射。
    const previous = gl.getRenderTarget()
    const clear = gl.autoClear
    try {
      gl.autoClear = true
      gl.setRenderTarget(target)
      gl.render(scene, mirror)
    } finally {
      gl.setRenderTarget(previous)
      gl.autoClear = clear
    }
  })

  return (
    <mesh rotation-x={-Math.PI/2}>
      <planeGeometry args={[300, 300]} />
      <shaderMaterial ref={water} vertexShader={VERT} fragmentShader={FRAG} uniforms={uniforms} />
    </mesh>
  )
}
