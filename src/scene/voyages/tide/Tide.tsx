import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { createRng } from '../../../textures/canvasKit'
import { trip } from '../trip'
import { buildShore } from './shore'
import { SEA_FRAG, SEA_VERT } from './water'
import { SKY_FRAG, SKY_VERT } from './sky'

const SHORE_VERT = /* glsl */ `
  attribute vec3 aTint;
  attribute float aMotion;
  uniform float uTime, uNight;
  varying vec3 vTint, vP;
  void main(){
    vP=position;
    float wind=.017*sin(2.1*position.x+.89*uTime)+.036*cos(1.7*position.z-.68*uTime);
    vP.xz+=aMotion*wind*vec2(.65,.85);
    vP.y+=aMotion*wind*.6;
    if(aMotion>1.5) {
      float mate=aMotion-2.;
      float angle=.124*uTime-.59-.19*mate;
      float beat=6.4*uTime-2.35*mate;
      float effort=.05+.52*smoothstep(-.47,.54,sin(2.*angle+mate));
      float spread=abs(position.x);
      vP=position;
      vP.y+=spread*effort*sin(beat-1.31*spread);
      vP.y-=.24*max(0.,spread-.41);
      vP.xz=mat2(-sin(angle),cos(angle),-cos(angle),-sin(angle))*vP.xz;
      vP+=vec3(21.*sin(angle),3.4+.88*mate+.62*sin(3.*angle),-10.-12.*cos(angle));
    } else if (position.z < -28. && position.z > -30. && abs(position.x-6.) < 5.) {
      vP.xy=vec2(6.,0.)+.42*(vP.xy-vec2(6.,0.));
      vP.x+=sin(.19*uTime)*.6;
      vP.y+=.06+.078*sin(.67*uTime)+.01*cos(.86*uTime)*(position.x-6.);
    }
    vTint=aTint;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
  }
`
const SHORE_FRAG = /* glsl */ `
  uniform float uNight;
  varying vec3 vTint, vP;
  void main(){
    vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
    float rim=.52+.7*abs(dot(n,normalize(vec3(-.26,.24,-1.))));
    float d=distance(vP,cameraPosition);
    float gold=exp(-.38*length(vP-vec3(0.,2.74,9.73)));
    vec3 tint=mix(vec3(1.,.72,.51), vec3(.041,.124,.245),uNight);
    vec3 lights=vec3(1.24,.46,.11)*gold;
    vec3 c=vTint*(rim*tint+lights);
    c+=mix(vec3(.136,.056,.053),vec3(.004,.016,.059),uNight)*smoothstep(13.,79.,d);
    c+=mix(vec3(.113,.035,.014),vec3(.002,.009,.021),uNight)*exp(-1.15*vP.y)*smoothstep(14.,42.,d);
    if(vTint.r>2.) c=vTint;
    gl_FragColor=vec4(c,1.);
  }
`

const SPRAY_VERT = /* glsl */ `
  uniform float uTime,uPulse,uHeart,uScale,uNight;
  uniform vec3 uPoint,uCenter,uRight,uUp;
  varying vec3 vTint;
  void main(){
    float seed=position.x;
    float a=position.y*6.2831853;
    float k=position.z;
    vec3 p;
    float brightness;
    if(k>1.) {
      // 波峰被风打碎，冷光随水珠飘起，近处的光点错开明灭。
      float phase=k-1.;
      float life=fract(phase+.37*uTime);
      float x=seed*21.-10.5;
      float z=-.63-3.28*position.y+.53*life;
      float crest=.5+.5*cos(1.356*z-.914*uTime+.48*sin(.87*x+.119*uTime));
      p=vec3(x+.15*life,.015+.42*sin(3.14*life)*(.49+.51*seed)+.096*crest,z);
      vTint=vec3(.036,1.37,2.67);
      brightness=pow(crest,3.)*smoothstep(.04,.19,life)*(1.-smoothstep(.36,.96,life))*(.47+.68*uNight);
    } else if(k<0.) {
      // 触碰潮水，溅起星砂般的冷光。
      float age=uTime-uPulse-.22*seed;
      if(age<0.||age>1.95){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vTint=vec3(0.);return;}
      float distanceAlong=age*(.21+.89*seed);
      float height=age*(2.65-1.73*age+1.4*seed);
      p=uPoint+vec3(sin(a)*distanceAlong,.08+height+.067*max(0.,uPoint.z),cos(a)*distanceAlong);
      brightness=smoothstep(0.,.05,age)*(1.-smoothstep(.63,1.86,age));
      vTint=mix(vec3(.03,1.24,2.76),vec3(.61,1.37,1.67),seed);
    } else {
      // 两道焰火从海面升起，彼此错半拍，在视野中交叠，然后落下点点碎金。
      float side=k<.5?-1.:1.;
      float age=uTime-uHeart-.32*(side+1.)-.24*seed;
      if(age<0.||age>4.8){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vTint=vec3(0.);return;}
      vec3 core=uCenter+uRight*(side*.68)+uUp*(.55+.22*side);
      float burst=smoothstep(.73,1.63,age);
      float disperse=smoothstep(1.6,4.65,age);
      float s=sin(a);
      vec2 form=.062*vec2(16.*s*s*s,13.*cos(a)-5.*cos(2.*a)-2.*cos(3.*a)-cos(4.*a));
      form*=.93+.098*seed+.25*disperse;
      float tail=fract(k*7.);
      vec3 start=core;
      start.y=.04;
      p=mix(start,core,1.-pow(1.-smoothstep(0.,.93,age),2.));
      p+=burst*(uRight*form.x+uUp*form.y);
      p+=burst*uRight*sin(a+tail*21.)*(.026+disperse*.51);
      p+=uUp*(.05*cos(42.*seed)-.19*tail*burst-disperse*(1.13+seed));
      brightness=smoothstep(.02,.35,age)*(1.-disperse)*(.64+.36*cos(seed*6.+age*6.));
      vTint=side>0.?vec3(2.61,.62,.32):vec3(.14,1.65,2.24);
      vTint=mix(vTint,vec3(2.21,1.24,.43),.56*tail+.41*disperse);
      brightness*=mix(.048,.92,burst);
    }
    vec4 mv=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float size=k>1.?1.52+2.64*fract(67.*seed):3.7+4.9*seed;
    gl_PointSize=clamp(uScale*size*5./max(1.,-mv.z),1.5,16.);
    vTint*=brightness*smoothstep(.31,.91,-mv.z);
  }
`
const SPRAY_FRAG = /* glsl */ `
  varying vec3 vTint;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float r=dot(p,p);
    gl_FragColor=vec4(vTint*(1.71*exp(-94.*r)+.23*exp(-17.*r)),1.);
  }
`

// 预先烘焙可平铺的泡沫纹理。红绿通道记录泡壁和泡心距离，蓝通道是星砂。
function laceMap() {
  const size=256, cells=19
  const rng=createRng(673)
  const sites=Float32Array.from({length:cells*cells*2},()=>rng())
  const pixels=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
    const u=i*cells/size, v=j*cells/size
    let first=4, second=4
    for(let y=Math.floor(v)-1;y<=Math.floor(v)+1;y++)for(let x=Math.floor(u)-1;x<=Math.floor(u)+1;x++) {
      const idx=2*((y+cells)%cells*cells+(x+cells)%cells)
      const dx=x+sites[idx]-u, dy=y+sites[idx+1]-v
      const d=dx*dx+dy*dy
      if(d<first){second=first;first=d}
      else if(d<second)second=d
    }
    const index=4*(i+j*size)
    pixels[index]=255*Math.exp(-12*(Math.sqrt(second)-Math.sqrt(first)))
    pixels[index+1]=255*Math.min(1,first*2.92)
    pixels[index+2]=255*Math.pow(rng(),38)
    pixels[index+3]=255
  }
  return new T.DataTexture(pixels,size,size)
}

function materials() {
  const rng=createRng(2512)
  const noise=new Uint8Array(256*256*4)
  for(let i=0;i<noise.length;i++) noise[i]=Math.floor(rng()*256)
  const map=new T.DataTexture(noise,256,256)
  const lace=laceMap()
  for(const tex of [map,lace]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.magFilter=T.LinearFilter
    tex.minFilter=T.LinearMipmapLinearFilter
    tex.generateMipmaps=true
    tex.needsUpdate=true
  }
  const p:number[]=[]
  for(let i=0;i<2260;i++)p.push(rng(),rng(),i<460?-1:rng())
  for(let i=0;i<3700;i++)p.push(rng(),rng(),1+rng())
  const spark=new T.BufferGeometry()
  spark.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const shore=buildShore()
  const uniforms={
    uNoise:{value:map},uLace:{value:lace},uTime:{value:0},uNight:{value:0},uRings:{value:trip.rings},
    uPulse:{value:-100},uHeart:{value:-100},uPoint:{value:trip.point},uScale:{value:1},
    uCenter:{value:trip.center},uRight:{value:trip.right},uUp:{value:trip.up},
  }
  return {map,lace,shore,spark,uniforms}
}

export function Tide({ active }: { active: boolean }) {
  const sky=useRef<T.ShaderMaterial>(null)
  const beach=useRef<T.ShaderMaterial>(null)
  const landscape=useRef<T.ShaderMaterial>(null)
  const glow=useRef<T.ShaderMaterial>(null)
  const {map,lace,shore,spark,uniforms}=useMemo(materials,[])
  useEffect(()=>()=>{ map.dispose(); lace.dispose(); shore.dispose(); spark.dispose() },[map,lace,shore,spark])

  useFrame(({gl,size})=>{
    if(!active) return
    const time=trip.time
    const cycle=time%52
    const night=T.MathUtils.smoothstep(cycle,1.7,8.6)*(1-T.MathUtils.smoothstep(cycle,34,50))
    for(const ref of [sky,beach,landscape,glow]){
      if(!ref.current)continue
      const u=ref.current.uniforms
      u.uTime.value=time
      u.uNight.value=night
      u.uPulse.value=trip.pulse
      u.uHeart.value=trip.heart
      u.uScale.value=Math.min(1.6,gl.getPixelRatio()*size.height/890)
    }
  })
  return <group>
    <mesh frustumCulled={false} renderOrder={-30}>
      <sphereGeometry args={[158,56,32]} />
      <shaderMaterial ref={sky} vertexShader={SKY_VERT} fragmentShader={SKY_FRAG}
        side={T.BackSide} depthWrite={false} uniforms={uniforms} />
    </mesh>
    <mesh frustumCulled={false}>
      <planeGeometry args={[2,2,198,288]} />
      <shaderMaterial ref={beach} vertexShader={SEA_VERT} fragmentShader={SEA_FRAG}
        side={T.DoubleSide} uniforms={uniforms} />
    </mesh>
    <mesh geometry={shore}>
      <shaderMaterial ref={landscape} vertexShader={SHORE_VERT} fragmentShader={SHORE_FRAG}
        side={T.DoubleSide} uniforms={uniforms} />
    </mesh>
    <points frustumCulled={false} geometry={spark} renderOrder={5}>
      <shaderMaterial ref={glow} vertexShader={SPRAY_VERT} fragmentShader={SPRAY_FRAG}
        transparent blending={T.AdditiveBlending} depthWrite={false} uniforms={uniforms} />
    </points>
  </group>
}
