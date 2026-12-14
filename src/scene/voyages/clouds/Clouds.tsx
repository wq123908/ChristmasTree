import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { useFrame } from '@react-three/fiber'
import { trip } from '../trip'
import { createRng } from '../../../textures/canvasKit'
import { islands } from './islands'
import { breezeTexture, fallsFrag, fallsVert, landFrag, landVert, skyFrag, skyVert, leafVert, leafFrag } from './atmosphere'
import { Whales } from './Whales'

// 两团尾迹的前端相当于两个玩家。沿心形曲线的两侧同时启程，在底部相遇。
const moteVert=/* glsl */ `
  uniform float uTime,uPulse,uHeart,uPixels;
  uniform vec3 uPoint,uCenter,uRight,uUp;
  attribute vec3 aSeed;
  varying vec3 glow;
  void main(){
    vec3 p=position;
    float k=aSeed.x, a=aSeed.y, b=aSeed.z;
    float strength=1.;
    float size=3.;
    if(k<0.){
      float total=mod(uTime*.53+7.*a,5.7);
      p+=vec3(.56*sin(2.*total+a*21.)+.64*total,-total*.81,.76*sin(total*1.7)+total*.42);
      glow=vec3(1.,.36,.51)*(.7+1.3*b)*smoothstep(.1,.85,total)*(1.-smoothstep(3.,5.7,total));
      size=4.+b*9.;
    }else if (k==0.) {
      p+=vec3(.71*cos(uTime+a*17.),.26*sin(uTime*2.+b*16.),.4*sin(uTime*.9+a));
      glow=vec3(2.52,1.51,.55)*(.52+.48*cos(15.*a+uTime*1.9));
      size=2.+6.*b;
    }else{
      float signX=k==1.?-1.:1.;
      float age=uTime-uHeart;
      float drag=a*a;
      float t=uTime-drag*1.24;
      float approach=t-uPulse;
      float attracted=smoothstep(0.,.88,approach)*(1.-smoothstep(3.9,6.2,approach));
      vec3 idle=vec3(1.34*sin(.81*t)+signX*1.32*cos(.27*t),1.15+.4*cos(.88*t+signX),-.5+1.05*sin(.71*t+signX));
      vec3 reunion=uPoint+vec3(.54*signX*cos(t*2.),.65+.25*sin(t*2.+signX),.53*signX*sin(t*2.));
      p=mix(idle,reunion,attracted);
      float trace=clamp(age*.41-.22,.0,1.);
      float line=3.1415926*trace*(1.-drag);
      float s=sin(line);
      float x=16.*s*s*s;
      float y=13.*cos(line)-5.*cos(2.*line)-2.*cos(3.*line)-cos(4.*line);
      vec3 target=uCenter+.078*(uRight*signX*x+uUp*y);
      float heart=smoothstep(.0,.62,age)*(1.-smoothstep(4.1,5.8,age));
      p=mix(p,target,heart);
      float seed=b*166.74+t*.54;
      p+=vec3(sin(seed*2.),cos(seed*1.1),sin(seed))*(.014+.15*drag)*(1.-.62*heart);
      float lead=1.-smoothstep(.0,.07,a);
      glow=mix(vec3(3.9,1.38,.17),vec3(.15,2.39,4.15),k-1.);
      strength=(.72+lead+heart*.23)*(1.-drag*(.89-.76*heart));
      size=8.+lead*31.;
    }
    vec4 mv=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(uPixels*size*4.6/max(.5,-mv.z),1.,55.);
    glow*=strength*smoothstep(.23,.9,-mv.z);
  }
`
const moteFrag=/* glsl */ `
  varying vec3 glow;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float r=dot(p,p);
    float star=exp(-240.*r)+.24*exp(-62.*r)+.069*exp(-14.*r);
    gl_FragColor=vec4(glow*star,1.);
  }
`

function motes(blossoms:number[]){
  const seed:number[]=[], p:number[]=[]
  const rng=createRng(20191225)
  for(let i=0;i<310;i++){
    const pick=Math.floor(rng()*blossoms.length/3)*3
    p.push(blossoms[pick]+rng()-.5,blossoms[pick+1]+rng()-.5,blossoms[pick+2]+rng()-.5)
    seed.push(-1,rng(),rng())
  }
  for(let i=0;i<670;i++){
    p.push((rng()-.5)*28,rng()**2*7,(rng()-.5)*26)
    seed.push(0,rng(),rng())
  }
  for(const id of [1,2])for(let i=0;i<440;i++){
    p.push(0,0,0)
    seed.push(id,i/440,rng())
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('aSeed',new T.Float32BufferAttribute(seed,3))
  return geo
}

let archipelago: ReturnType<typeof islands> | undefined
export function Clouds({active}:{active:boolean}){
  const {ground, water, blossoms, canopy}=archipelago ??= islands()
  const sprites=useMemo(()=>motes(blossoms),[blossoms])
  const noise=useMemo(breezeTexture,[])
  const sky=useRef<T.ShaderMaterial>(null)
  const land=useRef<T.ShaderMaterial>(null)
  const mist=useRef<T.ShaderMaterial>(null)
  const leaves=useRef<T.ShaderMaterial>(null)
  const pair=useRef<T.ShaderMaterial>(null)
  const uniforms=useMemo(()=>({
    uNoise:{value:noise},uTime:{value:0},uPulse:{value:-100},uHeart:{value:-100},
    uPoint:{value:trip.point},uCenter:{value:trip.center},uRight:{value:trip.right},
    uUp:{value:trip.up},uPixels:{value:1},
  }),[noise])
  useFrame(({gl,size})=>{
    if(!active) return
    for(const ref of [sky,land,mist,leaves,pair]){
      if(!ref.current) continue
      const u=ref.current.uniforms
      u.uTime.value=trip.time
      u.uPulse.value=trip.pulse
      u.uHeart.value=trip.heart
      u.uPixels.value=Math.min(1.7,gl.getPixelRatio()*size.height/890)
    }
  })
  useEffect(()=>()=>{ground.dispose();water.dispose();canopy.dispose();sprites.dispose();noise.dispose()},[ground,water,canopy,sprites,noise])
  return (
    <group>
      <mesh frustumCulled={false} renderOrder={100}>
        <sphereGeometry args={[170,48,24]} />
        <shaderMaterial ref={sky} side={T.BackSide} depthWrite={false} uniforms={uniforms} vertexShader={skyVert} fragmentShader={skyFrag} />
      </mesh>
      <mesh geometry={ground}>
        <shaderMaterial ref={land} side={T.DoubleSide} uniforms={uniforms} vertexShader={landVert} fragmentShader={landFrag} />
      </mesh>
      <points geometry={canopy}>
        <shaderMaterial ref={leaves} uniforms={uniforms} vertexShader={leafVert} fragmentShader={leafFrag} />
      </points>
      <mesh geometry={water}>
        <shaderMaterial ref={mist} side={T.DoubleSide} transparent depthWrite={false} forceSinglePass
          uniforms={uniforms} vertexShader={fallsVert} fragmentShader={fallsFrag} />
      </mesh>
      <Whales noise={noise} active={active} />
      <points geometry={sprites} frustumCulled={false} renderOrder={8}>
        <shaderMaterial ref={pair} transparent depthWrite={false} blending={T.AdditiveBlending}
          uniforms={uniforms} vertexShader={moteVert} fragmentShader={moteFrag} />
      </points>
    </group>
  )
}
