import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { trip } from '../trip'
import { createRng } from '../../../textures/canvasKit'

const { sin, cos, PI } = Math
const tau = PI*2

// 首尾轴为 X。背高、腹深与半宽分别插值，颌线在胸鳍之前和腹褶交汇。
const stations = [
  [-6.6,.01,.01,.01],[-6.53,.19,.17,.48],[-6.34,.33,.46,.78],[-5.8,.48,.91,1.12],[-5,.69,1.19,1.31],
  [-3.8,1.10,1.44,1.46],[-2.3,1.41,1.51,1.53],[-.8,1.39,1.36,1.41],
  [1,1.21,1.01,1.07],[2.4,.89,.68,.72],[3.6,.56,.38,.46],[5,.29,.21,.24],[5.8,.15,.15,.23],[6.35,.01,.01,.025],
]
function shape(x:number) {
  let i=0
  while (i<stations.length-2 && stations[i+1][0]<x) i++
  const f=(x-stations[i][0])/(stations[i+1][0]-stations[i][0])
  const radius=(j:number)=>{
    const a=stations[Math.max(i-1,0)][j], b=stations[i][j]
    const c=stations[i+1][j], d=stations[Math.min(i+2,stations.length-1)][j]
    return b+.5*f*((c-a)+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
  }
  return [radius(1),radius(2),radius(3)]
}

function humpback() {
  const xyz:number[]=[], skin:number[]=[], indices:number[]=[]
  // tag 0 为躯干，1 胸鳍，2 尾叶，3 背鳍，其余为眼睛。
  type Vertex=[number,number,number,number,number,number]
  const patch=(width:number,height:number,point:(u:number,v:number)=>Vertex)=>{
    for(let i=0;i<=width;i++)for(let j=0;j<=height;j++) {
      const [x,y,z,id,a,b]=point(i/width,j/height)
      const k=xyz.length/3
      xyz.push(x,y,z); skin.push(id,a,b)
      if(i && j) indices.push(k,k-1,k-height-1,k-1,k-height-2,k-height-1)
    }
  }
  patch(154,108,(u,v)=>{
    const x=-6.6+12.95*u, a=(v-.5)*tau
    const [top,belly,w]=shape(x)
    const seam=.092+.088*sin((x+5.85)*1.4)
    const jaw=Math.exp(-((cos(a)+seam)**2)*680)*T.MathUtils.smoothstep(-x,3.15,3.75)
    const ridges=Math.max(0,cos(a))**14*Math.max(0,-x-3)*.019
    const throat=T.MathUtils.smoothstep(-cos(a),.23,.55)*T.MathUtils.smoothstep(-x,.45,3.5)
    const fold=.012*throat*cos(64*a)
    return [x,cos(a)*((cos(a)>0?top:belly)+fold)+ridges,sin(a)*(w+fold)*(1-.024*jaw),0,a,jaw]
  })
  for(const side of [-1,1]) {
    patch(50,18,(u,v)=>{
      const a=v*tau
      const chord=(.41+.56*sin(PI*u)**.55)*(1-u**1.5)**.61
      const f=.063*sin(u*57)*Math.max(0,-cos(a))**4
      return [-2.71+1.36*u+1.26*u*u + chord*(cos(a)+f),
        -.35-1.95*u+.99*u*u*u+chord*(.25*sin(a)+.22*cos(a)*u),side*(1.12+3.51*u),1,u,sin(a)]
    })
    patch(44,18,(u,v)=>{
      const a=v*tau, w=(.38+.58*sin(u*PI)**.75)*(1-u**2)**.61
      return [5.85-.17*sin(PI*u)+1.23*u**2 + w*cos(a),.19*sin(a)*w+.32*u**2-.12*sin(PI*u),side*3.29*u,2,u,sin(a)]
    })
    for(const k of [4,5,6]){
      patch(13,10,(u,v)=>{
        const r=k===4?.121:k===5?.089:.018
        const a=tau*u,b=PI*v
        return [-3.48+r*cos(a)*sin(b)-(k===6?.031:0),-.083+.71*r*cos(b)+(k===6?.021:0),
          side*(1.493+(k-4)*.038+.53*r*sin(a)*sin(b)),k,0,0]
      })
    }
    // 座头鲸吻部沿下颌和头顶有成排的小瘤。
    for(let i=0;i<22;i++){
      const x=-6.44+i*.117, a=side*(i%2===0?1.28:.67)+.055*sin(2.35*i)
      const [top,,w]=shape(x)
      const size=.032+.023*sin(PI*i/22)
      patch(7,5,(u,v)=>[x+size*1.42*cos(u*tau)*sin(v*PI),
        cos(a)*top+size*sin(u*tau)*sin(v*PI),sin(a)*w+size*cos(v*PI),7,0,0])
    }
  }
  patch(24,12,(u,v)=>[2.04+u*.74+(.65-.63*u)*cos(v*tau),.74+.55*u,.16*sin(v*tau)*(1-u),3,u,0])
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('aSkin',new T.Float32BufferAttribute(skin,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const VERT = /* glsl */ `
  uniform float uPhase;
  attribute vec3 aSkin;
  varying vec3 vSkin, vP, vNormal, vWorld;
  void main(){
    vec3 p=position;
    vec3 n=normal;
    if(aSkin.x==1.){
      float tilt=(.083+.29*cos(.72*uPhase - aSkin.y*.58))*sign(p.z);
      mat2 spin=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
      vec2 pivot=vec2(-.35,sign(p.z)*1.12);
      p.yz=pivot+spin*(p.yz-pivot);
      n.yz=spin*n.yz;
    }
    float stem=max(0.,p.x+1.);
    float phase=uPhase-.29*stem;
    p.y+=stem*stem*.031*sin(phase);
    n.x-=n.y*stem*.031*(2.*sin(phase)-.29*stem*cos(phase));
    vNormal=mat3(modelMatrix)*n;
    vSkin=aSkin; vP=position;
    vWorld=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }
`
const FRAG = /* glsl */ `
  varying vec3 vSkin,vP,vNormal,vWorld;
  uniform sampler2D uNoise;
  uniform float uPhase;
  float field(vec3 p){
    vec3 a=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 layers=textureLod(uNoise,(a.xz+f.xz+a.y*vec2(37.,79.)+.5)/256.,0.).rg;
    return mix(layers.x,layers.y,f.y);
  }
  float gas(vec3 p) {
    return .46*field(p)+.27*field(2.16*p)+.16*field(4.2*p)+.074*field(8.53*p)+.035*field(17.4*p);
  }
  float stars(vec2 uv, float scale) {
    vec2 q=uv*scale;
    vec3 light=textureLod(uNoise,(floor(q)+.5)/256.,0.).rba;
    vec2 d=fract(q)-.15-.7*light.xy;
    float width=clamp(length(fwidth(q))*.28,.012,.21);
    float r2=dot(d,d);
    float flare=exp(-r2/(.002+width*width));
    return smoothstep(.68,.985,light.z)*(flare+.055*exp(-47.*r2));
  }
  void main(){
    vec3 view=normalize(cameraPosition-vWorld);
    vec3 n=normalize(vNormal);
    if(dot(view,n)<0.) n=-n;
    vec3 l=normalize(vec3(-.398,.094,-.91254));
    float edge=1.-clamp(dot(n,view),.0,1.);
    float backlit=smoothstep(-.28,.5,dot(n,l));
    float height=cos(vSkin.y);
    float fin=step(.5,vSkin.x);
    vec2 uv=mix(vec2(vP.x,vSkin.y*1.24),vec2(vP.x,vP.z),fin);
    float warp=gas(vP*1.49);
    float swirl=gas(vP*vec3(3.,6.,4.)+1.43*warp);
    float grain=field(vP*51.);
    float pattern=warp*.37+swirl*.52+grain*.11;
    float line=height-.32-.34*sin(.86*vP.x+.29)-.47*(warp-.5);
    float current=mix(exp(-abs(line)*2.47), .3+.65*vSkin.y,fin);
    float belly=smoothstep(.29,.55,-height+.61*(pattern-.5));
    float rib=.5+.5*sin(vSkin.y*64.+vP.x*.62);
    float pleat=pow(rib,4.)*smoothstep(-.5,1.9,-vP.x);
    vec3 alabaster=vec3(.091,.212,.342)*(.55-.42*pleat+.21*pattern+.19*grain);
    vec3 deep=mix(vec3(.0018,.006,.023),vec3(.019,.122,.203),pattern*pattern);
    vec3 color=mix(deep,alabaster,belly);
    if(fin>.5) color=mix(deep,vec3(.12,.47,.63),smoothstep(.55,1.03,vSkin.y+.41*(swirl-.5)));
    float heat=.5+.5*cos(vP.x*1.5-uPhase*2.-5.*swirl);
    float broad=pow(clamp(current*.94+.76*(pattern-.47),0.,1.),2.);
    vec3 nebula=mix(vec3(.065,.143,.63),vec3(.025,.78,.78),smoothstep(.28,.75,swirl));
    float starscape=.7*stars(uv,5.)+stars(uv,12.)*.61+stars(uv,26.)*.25;
    vec3 starlight=mix(vec3(1.,.61,.22),vec3(.29,.81,1.),smoothstep(.20,.58,warp));
    vec3 light=nebula*(.11+.83*heat)*(.125+.875*swirl)*broad;
    light+=starlight*starscape*(.13+1.85*heat+4.*current);
    // 鳍尖与侧线有脉动的星尘，腹部沟壑沿着胸腔收束。
    float filament=exp(-106.*abs(line+.29*(swirl-.5)))*smoothstep(.31,.58,pattern);
    light+=vec3(.19,.93,1.6)*filament*heat;
    light*=1.-.93*belly*(1.-fin);
    vec3 lit=color*(vec3(.18,.31,.56)+vec3(1.45,.30,.08)*max(0.,-n.y)*smoothstep(-.66,.55,dot(n,l)));
    lit+=vec3(.005,.044,.091)*max(0.,n.y);
    lit+=light;
    lit*=1.-.94*vSkin.z*(1.-fin);
    if(vSkin.x>6.5) lit=vec3(.019,.074,.137)+vec3(.11,.46,.71)*edge;
    else if(vSkin.x>3.5) lit=vSkin.x<4.5? vec3(.86,.34,.077):vSkin.x<5.5?vec3(.002,.011,.021):vec3(5.,3.,1.);
    vec3 glint=mix(vec3(.054,.68,1.24),vec3(3.38,1.29,.315),backlit);
    float rim=(vSkin.x>3.5?.16:1.)*(.24*pow(edge,4.)+1.43*pow(edge,14.));
    lit+=glint*rim*(.51+.72*grain);
    float haze=.62*smoothstep(24.,61.,distance(vWorld,cameraPosition));
    vec3 mist=vec3(.041,.036,.12)+vec3(.38,.107,.062)*pow(max(0.,-dot(view,l)),12.);
    gl_FragColor=vec4(mix(lit,mist,haze),1.);
  }
`

// 取两侧鳍尖与尾叶为四条流线。把每颗星尘在流线上的初始位置和偏移预先写入，
// 每帧在顶点阶段回溯摆鳍相位，亮点会沿着上一拍鳍尖划出的轨迹逐渐散开。
function wake() {
  const seed=createRng(20191225)
  const data:number[]=[]
  const stream:number[]=[]
  for(let i=0;i<12800;i++) {
    data.push(seed(),seed(),seed())
    stream.push((i%4)+.5)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(data,3))
  g.setAttribute('aStream',new T.Float32BufferAttribute(stream,1))
  return g
}
const trailVert=/* glsl */ `
  uniform float uTime,uPhase,uPixels,uTempo;
  attribute float aStream;
  varying vec3 vGlow;
  void main(){
    float width=position.y;
    float seed=position.z;
    float side=mod(floor(aStream),2.)*2.-1.;
    float life=fract(position.x+uTime*(.096+.029*seed));
    bool tail=aStream>=2.;
    float distanceAlong=life*(tail?10.:12.);
    float phase=uPhase-uTempo*distanceAlong*.54;
    float tilt=.083+.29*cos(.72*phase-.58);
    float x=tail?7.08:-.09;
    float y=tail?.32:-.35-.96*cos(tilt)-3.51*sin(tilt);
    float z=tail?3.29:1.12-.96*sin(tilt)+3.51*cos(tilt);
    y+=pow(x+1.,2.)*.031*sin(phase-.29*(x+1.));
    float coil=distanceAlong*.9+.71*uTime+seed*6.283;
    float spread=.027+pow(life,1.1)*(.163+.421*width)+width*width*(.13+1.22*life);
    vec3 p=vec3(x+distanceAlong,y-.61*life+spread*cos(coil),side*(z+spread*sin(coil)));
    p.z+=distanceAlong*distanceAlong*.023;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float spark=pow(seed,13.);
    gl_PointSize=clamp((4.2+spark*10.+width*width*5.)*uPixels*18./max(.1,-mv.z),1.4,26.);
    float fade=(1.-smoothstep(.07,1.,life))*smoothstep(0.,.09,life);
    float shine=.64+.36*sin(5.*uTime+width*250.);
    vec3 tint=mix(vec3(.066,.53,1.),vec3(.52,.24,.95),life);
    if (width>.8) tint=vec3(1.,.49,.135);
    vGlow=tint*fade*shine*(.81+3.36*spark)*smoothstep(1.,3.,-mv.z);
  }
`
const trailFrag=/* glsl */ `
  varying vec3 vGlow;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float r=dot(p,p);
    gl_FragColor=vec4(vGlow*(exp(-106.*r)+.105*exp(-22.*r)),1.);
  }
`

function Singer({ geo, dust, noise, calf, active, far=false }: {
  geo:T.BufferGeometry; dust:T.BufferGeometry; noise:T.Texture; calf:boolean; active:boolean; far?:boolean
}) {
  const body=useRef<T.Group>(null)
  const tempo=far?.72:calf?1.35:1.08
  const uniforms=useMemo(()=>({
    uPhase:{value:0},uNoise:{value:noise},uTime:{value:0},uPixels:{value:1},uTempo:{value:tempo}
  }),[noise,tempo])
  useFrame(({size,gl})=>{
    if(!body.current || !active) return
    const mesh=body.current
    const t=trip.time
    const phase=t*tempo+(calf?0:-2.4)
    if(far) {
      // 近处的母子会从头顶游向身后。远方两头沿反方向巡游，依次从云隙跃起。
      const a=1.78-.037*t+(calf?PI:0)
      const r=40+5.8*sin(a*3.)
      mesh.position.set(-r*sin(a),13.4+4.3*sin(a*4.7+1.82)+.52*sin(phase),-r*cos(a))
      mesh.rotation.set(.41*sin(t*.31),a+PI-.38*cos(a*3),.28*cos(a*4.7+1.82)-.074*cos(phase),'YXZ')
    } else {
      const a=t*.074-(calf ? .59 : .182)
      const z=calf?19:13.8
      mesh.position.set(-z*sin(a), (calf?12.15:5.93)+.73*sin(2*a+.38)+.18*sin(phase), -z*cos(a))
      mesh.rotation.set(.215+.125*sin(t*.55-.5),a+.18,-.09*cos(2*a+.38)-.035*cos(phase),'YXZ')
    }
    for(const child of mesh.children) {
      const u=(child as T.Mesh<T.BufferGeometry,T.ShaderMaterial>).material.uniforms
      u.uPhase.value=phase
      u.uTime.value=t
      u.uPixels.value=(far?1.65:calf?.66:1.)*Math.min(1.75,size.height*gl.getPixelRatio()/890)
    }
  })
  return <group ref={body} scale={far ? 1.82 : calf ? .58 : 1.34}>
    <mesh geometry={geo}>
      <shaderMaterial uniforms={uniforms} side={T.DoubleSide} vertexShader={VERT} fragmentShader={FRAG} />
    </mesh>
    <points geometry={dust} frustumCulled={false} renderOrder={6}>
      <shaderMaterial uniforms={uniforms} vertexShader={trailVert} fragmentShader={trailFrag}
        transparent blending={T.AdditiveBlending} depthWrite={false} />
    </points>
  </group>
}
export function Whales({noise,active}:{noise:T.Texture;active:boolean}) {
  const geo=useMemo(humpback,[])
  const dust=useMemo(wake,[])
  useEffect(()=>()=>{geo.dispose();dust.dispose()},[geo,dust])
  const shared={geo,dust,noise,active}
  return <>
    <Singer {...shared} calf={false} />
    <Singer {...shared} calf />
    <Singer {...shared} calf={false} far />
    <Singer {...shared} calf far />
  </>
}
