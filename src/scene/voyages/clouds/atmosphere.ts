import * as T from 'three'
import { createRng } from '../../../textures/canvasKit'

// 体积噪声的两层相邻切片共用一次双线性采样。
export function breezeTexture(){
  const rand = createRng(128)
  const pixels = new Uint8Array(256*256*4)
  for(let i=0;i<pixels.length;i++)pixels[i]=rand()*256
  for(let i=0;i<256;i++)for(let j=0;j<256;j++)
    pixels[4*(i*256+j)+1]=pixels[4*(((i+79)%256)*256+(j+37)%256)]
  const tex=new T.DataTexture(pixels,256,256)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipMapLinearFilter
  tex.needsUpdate=true
  return tex
}

export const skyVert=/* glsl */ `
  varying vec3 vDir;
  void main(){
    vDir=position;
    vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
    gl_Position=p.xyww;
  }
`

export const skyFrag=/* glsl */ `
  varying vec3 vDir;
  uniform sampler2D uNoise;
  uniform float uTime;
  const vec3 sun=vec3(-.398,.094,-.91254);
  float field(vec3 p){
    vec3 a=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 layers=textureLod(uNoise,(a.xz+f.xz+a.y*vec2(37.,79.)+.5)/256.,0.).rg;
    return mix(layers.x,layers.y,f.y);
  }
  float accumulation(vec3 p){
    return field(p)*.52+field(p*2.18)*.26+field(p*4.52)*.137+field(p*9.4)*.083;
  }
  float sparks(vec2 uv) {
    vec4 rnd=textureLod(uNoise,(floor(uv)+.5)/256.,0.);
    vec2 delta=fract(uv)-(.16+.68*rnd.rg);
    float r2=dot(delta,delta);
    float shine=.78+.22*sin(58.*rnd.g+uTime*1.52);
    return smoothstep(.857,.99,rnd.b)*shine*(exp(-310.*r2)+.095*exp(-28.*r2));
  }
  // 日落后最后一道光从云隙进入，微尘散射随视线与太阳夹角衰减。
  vec3 scatter(vec3 d){
    float r=distance(d,sun);
    vec3 fromSun=normalize(d-sun+vec3(.00003));
    float beams=field(fromSun*13.+vec3(0.,uTime*.084,0.));
    beams=pow(.5*beams+.32*field(fromSun*37.+uTime*.027)+.18*field(fromSun*137.),3.);
    float rays=(.96*beams+.014)*exp(-3.88*r)*smoothstep(.01,.14,r);
    float intensity=1.23*exp(-10.*r)+.65*exp(-6.9*r)+rays;
    vec3 color=mix(vec3(.026,.039,.152),vec3(.0011,.0028,.017),smoothstep(0.,.57,d.y));
    color+=vec3(.009,.035,.052)*exp(-5.4*abs(.22-d.y));
    color+=vec3(.52,.124,.036)*exp(-abs(d.y-.055)*11.)*(.15+.85*pow(max(0.,dot(d,sun)),4.));
    color+=intensity*vec3(1.06,.321,.083);
    color+=vec3(2.1,.82,.29)*exp(-r*27.);
    color+=vec3(8.,5.1,2.7)*(1.-smoothstep(.033,.035,r));
    return color;
  }
  // 晚霞中高空的冷色尘带与绢云
  vec3 distant(vec3 d){
    float a=dot(d,normalize(vec3(-.36,.8,.39)));
    vec3 p=d*7.6+vec3(.0033*uTime,.0,.0);
    float warp=accumulation(p*1.48);
    float gas=accumulation(p*3.1+warp*2.65);
    float dust=accumulation(p*12.+gas*4.14);
    float band=exp(-7.6*abs(a+.18*warp-.1));
    float glow=pow(max(.0,gas+warp*.44-.06),3.)*band;
    vec3 tonality=mix(vec3(.006,.214,.38),vec3(.08,.026,.26),warp);
    vec3 c=glow*tonality*(.72+dust);
    c+=vec3(.24,.43,.42)*pow(dust,3.)*glow;
    c+=vec3(.053,.037,.148)*smoothstep(.24,.67,warp*gas);
    // 远方的云塔沿视野左右分布，在中央打开透光的谷口。
    vec2 starPlane=d.xz/(1.+d.y);
    float stars=sparks(starPlane*52.)+1.3*sparks(starPlane*97.);
    c+=vec3(.76,1.19,1.72)*stars*smoothstep(.04,.43,d.y);
    float profile=-.003+.42*d.x*d.x+.17*d.z*d.z*d.x*d.x;
    float line=profile-d.y+.47*(warp-.54)+.157*(gas-.53)+.067*(dust-.5);
    float mask=smoothstep(-.016,.018,line);
    vec3 rim=vec3(1.52,.56,.22)*pow(max(0.,dot(sun,d)),13.);
    c+=rim*.47*exp(-abs(line)*64.);
    vec3 vapor=mix(vec3(.003,.008,.034),vec3(.022,.046,.113),gas);
    vapor+=rim*exp(-abs(line)*14.)*(.056+.54*warp);
    c=mix(c,vapor,mask*.88);
    return c;
  }
  void main(){
    vec3 d=normalize(vDir);
    float view=max(0.,dot(d,sun));
    vec3 day=scatter(d);
    if(d.y>-.18)day+=distant(d)*smoothstep(-.18,.05,d.y);
    if(d.y<.34){
      vec4 result=vec4(0.);
      float top=.021+.26*d.x*d.x;
      // 沿视线从云海边缘向远处累积密度，两次太阳方向的取样给云峰描金边。
      for(int i=0;i<20;i++){
        if(result.a>.993) break;
        float j=float(i);
        float t=6.8+j*(.76+j*.116)*clamp(1.+d.y*1.2,.43,1.16);
        vec3 p=cameraPosition+d*t;
        float ceiling=top*max(0.,t-19.)-.87-1.1*exp(-.076*t);
        if(p.y>ceiling+4.) continue;
        vec3 q=(p+vec3(.31,0.,.049)*uTime)*vec3(.128,.213,.128);
        float detail=field(q*16.2);
        float billow=.96*accumulation(q+.32*field(q*2.2))+.04*detail;
        float height=p.y-ceiling;
        float density=billow-.552-.078*height;
        if(density<=-.006) continue;
        vec3 b=q+.34*sun+vec3(.0,.031,.0);
        float cover=.58*field(b)+.28*field(2.18*b)+.14*field(4.52*b);
        float exposed=clamp(.39+3.31*(billow-cover)+.098*height,0.,1.);
        float light=pow(exposed,3.)*(.07+.93*pow(view,3.));
        vec3 color=mix(vec3(.002,.004,.018),vec3(.072,.095,.212),exposed*exposed);
        color+=vec3(.052,.043,.089)*exp(-.28*abs(height))*pow(view,2.);
        color+=vec3(1.46,.575,.212)*light;
        color+=vec3(.098,.029,.016)*pow(view,12.);
        color=mix(color,day*.42,smoothstep(23.,75.,t)*.86);
        float alpha=smoothstep(-.006,.27,density)*(1.-result.a);
        result+=vec4(color*alpha,alpha);
      }
      day=mix(day,result.rgb+day*(1.-result.a),1.-smoothstep(.17,.34,d.y));
    }
    gl_FragColor=vec4(day,1.);
  }
`

export const landVert=/* glsl */ `
  attribute vec3 aInfo;
  uniform float uTime;
  varying vec3 vInfo,vWorld;
  void main(){
    vec3 p=position;
    float wind=sin(p.x*2.7+p.z*.84+uTime*1.59)+.43*sin(uTime*3.52-p.z*4.12);
    if(aInfo.x>2.5) {
      float strength=aInfo.x<4.5?.014:.052;
      p.xz+=aInfo.z*strength*vec2(wind+1.04,.24*sin(wind));
    }
    vInfo=aInfo;
    vWorld=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

export const landFrag=/* glsl */ `
  varying vec3 vInfo,vWorld;
  uniform sampler2D uNoise;
  uniform float uTime,uPulse;
  uniform vec3 uPoint;
  void main(){
    float kind=vInfo.x;
    float seed=vInfo.y;
    vec3 dir=cameraPosition-vWorld;
    float d=length(dir);
    vec3 light=normalize(vec3(-.31,.35,-.938));
    vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    float front=dot(n,light);
    vec2 uv=vWorld.xz+vec2(.37,1.6)*vWorld.y;
    vec3 a=texture2D(uNoise,uv*.037).bgr;
    float grain=texture2D(uNoise,uv*.194).b;
    vec3 ink=vec3(0.);
    float gold=max(0.,front);
    if(kind<.5){
      vec2 seam=vec2(.48*vWorld.x+.74*vWorld.z,.17*vWorld.y);
      float strata=texture2D(uNoise,seam*.13+.013*a.xy).b;
      float blue=seed*.35+.35*strata+.19*grain+.11*a.x;
      ink=mix(vec3(.034,.021,.091),vec3(.215,.131,.219),blue*blue);
      ink*=.75+.57*a.z;
    }else if(kind<1.5 || kind>6.5){
      ink=mix(vec3(.017,.045,.062),vec3(.22,.26,.073),seed*(grain+a.g));
    }else if(kind<2.5){
      ink=mix(vec3(.031,.013,.036),vec3(.181,.075,.068),grain*a.x);
    }else if(kind<3.5){
      ink=mix(vec3(.034,.027,.083),vec3(.29,.33,.12),seed*a.x);
      gold+=.22*abs(front);
    }else if(kind<4.5){
      ink=mix(vec3(.182,.023,.13),vec3(1.32,.46,.53),smoothstep(.2,1.22,.43*a.x+.26*grain+seed*.65));
      gold+=.22*abs(front);
    }else if(kind<5.5){
      ink=mix(vec3(.012,.034,.046),vec3(.394,.445,.116),vInfo.z*(.5+.5*seed));
      gold=.38*vInfo.z*abs(front);
    }else{
      ink=mix(vec3(.53,.12,.21),vec3(1.57,.92,.37),seed);
      gold*=.43;
    }
    vec3 col=ink*vec3(.088,.155,.28)+gold*(ink+vec3(.057,.019,.017))*vec3(.67,.23,.082);
    if(kind>.5 && kind<1.5) {
      float patchiness=texture2D(uNoise,uv*.008).r;
      col=mix(vec3(.003,.009,.026),vec3(.029,.087,.116),patchiness*(.39+.61*grain));
      col+=vec3(.28,.104,.059)*pow(max(.0,-dot(normalize(dir),light)),9.)*patchiness;
    }
    if(kind>4.5 && kind<6.5){
      col+=vec3(.084,.19,.29)*vInfo.z*seed;
      if(kind>5.5)col+=vec3(1.05,.56,.31)*seed;
    }
    float rim=pow(max(0.,1.-abs(dot(normalize(dir),n))),3.);
    col+=vec3(.23,.098,.04)*rim*gold;
    float frost=clamp(1.-exp(-d*.014)+.59*smoothstep(.0,11.,-vWorld.y),0.,.98);
    float sundown=pow(max(0.,-dot(normalize(dir),vec3(-.398,.094,-.91254))),9.);
    vec3 vapor=vec3(.035,.041,.112)+vec3(.36,.112,.054)*sundown;
    col=mix(col,vapor,frost*frost);
    float r=length(vWorld.xz-uPoint.xz);
    float age=uTime-uPulse;
    col+=vec3(1.,.43,.12)*exp(-1.5*age-7.*abs(r-2.4*age));
    gl_FragColor=vec4(col,1.);
  }
`

export const leafVert=/* glsl */ `
  attribute vec3 aLeaf;
  uniform float uTime,uPixels;
  varying vec3 vTint;
  varying float vPhase;
  void main(){
    float light=aLeaf.z;
    vPhase=dot(position,vec3(4.,31.,19.));
    vec3 p=position;
    p.x+=.041*sin(p.z*4.+p.y*5.3+uTime*1.7)+.009*sin(vPhase+uTime*2.7);
    vec4 mv=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(aLeaf.y*445.*projectionMatrix[1][1]*uPixels/max(.13,-mv.z),1.,92.);
    vec3 cherry=mix(vec3(.038,.008,.034),vec3(1.12,.24,.31),light*light*light);
    vec3 pine=mix(vec3(.004,.012,.044),vec3(.13,.19,.15),light*light);
    vTint=mix(aLeaf.x>3.5?cherry:pine,vec3(.082,.077,.136),smoothstep(12.,71.,-mv.z)*.81);
  }
`
export const leafFrag=/* glsl */ `
  varying vec3 vTint;
  varying float vPhase;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float a=atan(p.y,p.x)+vPhase;
    float r=length(p)*2.;
    if(r>.79+.138*cos(5.*a)+.072*sin(13.*a)) discard;
    gl_FragColor=vec4(vTint*(.42+.61*r-.49*p.y+.14*sin(5.*a)),1.);
  }
`

export const fallsVert=/* glsl */ `
  attribute vec3 aInfo;
  uniform float uTime;
  varying vec3 vInfo;
  void main(){
    vInfo=aInfo;
    vec3 p=position;
    p.x+=aInfo.x*aInfo.x*.56*sin(3.1*aInfo.x+.45*uTime+26.*aInfo.z);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

export const fallsFrag=/* glsl */ `
  varying vec3 vInfo;
  uniform float uTime;
  uniform sampler2D uNoise;
  void main(){
    float u=vInfo.x;
    float f=.5-abs(vInfo.y-.5);
    vec2 p=vec2(vInfo.y,u-uTime*.44);
    float strand=texture2D(uNoise,p*vec2(.16,.023)+vInfo.z).r;
    float spray=texture2D(uNoise,p*vec2(.059,.12)+vInfo.z).b;
    vec3 water=mix(vec3(.023,.079,.217),vec3(.36,.74,1.23),.64*strand+.36*spray);
    float fall=smoothstep(.0,.28,f)*(1.-smoothstep(.23,.77,u))*smoothstep(.0,.1,u);
    gl_FragColor=vec4(water,fall*(.30+.69*strand));
  }
`
