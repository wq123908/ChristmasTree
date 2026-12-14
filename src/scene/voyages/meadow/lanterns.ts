import { BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry } from 'three'
import { createRng } from '../../../textures/canvasKit'

/** 纸罩从开口向上鼓起，上缘略收。四角由圆弧过渡，烛火藏在底部。 */
export function lanterns() {
  const paper = new InstancedBufferGeometry(), halo = new InstancedBufferGeometry()
  const p: number[] = [], indices: number[] = [], anchors: number[] = [], motion: number[] = []
  const sides=12
  const round = (x: number) => Math.sign(x)*Math.abs(x)**.61
  for (const [h,r] of [[-.51,.21],[-.47,.22],[.15,.344],[.41,.351],[.49,.302],[.52,0]]) {
    const base = p.length/3
    for(let n=0;n<sides;n++){
      const angle=n*2*Math.PI/sides
      p.push(round(Math.cos(angle))*r,h,round(Math.sin(angle))*r)
      if(base===0) continue
      const a=base+n, b=base+(n+1)%sides
      indices.push(a-sides,a,b, a-sides,b,b-sides)
    }
  }
  paper.setAttribute('position',new Float32BufferAttribute(p,3))
  paper.setIndex(indices)
  halo.setAttribute('position',new Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3))
  halo.setIndex([0,1,2,0,2,3])
  const rand = createRng(25122019)
  const launch = (x:number,y:number,z:number,scale:number) => {
    const spread = Math.hypot(x,z)
    const limit = 11 + spread*.93
    anchors.push(x,y,z,scale)
    motion.push(limit,rand()*2*Math.PI,.32+.28*rand()+spread*.006,rand())
  }
  // 前排拉开距离，构成近景视差。
  launch(-4.93,2.86,-6.45,.71)
  launch(-2.28,1.22,-10.24,.59)
  launch(-8.43,3.79,-9.1,.74)
  launch(-1.91,2.02,-10.9,.47)
  for (let i=0;i<960;i++) {
    const radius=i<180?13+rand()*29:42+rand()*48
    const angle=rand()*2*Math.PI
    const x=Math.sin(angle)*radius, z=-Math.cos(angle)*radius
    const y=2.4+Math.pow(rand(),1.85)*radius*(.65+.53*rand())
    launch(x,y,z,(.34+.59*rand())*(radius>42?.72:1))
  }
  // 谷底的灯错开升空，即使第一排升到头顶，月下也有新的灯火。
  for(let i=0;i<52;i++) {
    const x=-2.37-rand()*9.1, z=-10.8-rand()*13
    const top=11+Math.hypot(x,z)*.93
    launch(x,top-1.5-rand()*18,z,.29+.49*rand())
  }
  const origins=new InstancedBufferAttribute(new Float32Array(anchors),4)
  const phases=new InstancedBufferAttribute(new Float32Array(motion),4)
  for (const g of [paper,halo]) {
    g.setAttribute('aOrigin',origins)
    g.setAttribute('aPhase',phases)
    g.instanceCount=anchors.length/4
  }
  return { paper, halo }
}

export function constellations() {
  const points = [], lights = []
  const rand=createRng(71225)
  for(let i=0;i<26600;i++){
    const a=rand()*Math.PI*2, h=.08+rand()*.92
    const r=Math.sqrt(1-h*h)
    const x=Math.cos(a)*r, z=Math.sin(a)*r
    if (Math.hypot(x+.395,h-.349,z+.85)<.061) continue
    points.push(x,h,z)
    lights.push(rand()**18,rand())
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  g.setAttribute('aLight',new Float32BufferAttribute(lights,2))
  return g
}

export const starVertex = /* glsl */ `
  uniform float uTime, uPixels;
  attribute vec2 aLight;
  varying vec3 vTint;
  void main() {
    vec4 clip=projectionMatrix*viewMatrix*vec4(cameraPosition+position*150.,1.);
    gl_Position=clip.xyww;
    float k=aLight.x;
    gl_PointSize=clamp((1.29+5.5*k)*uPixels/960.,1.,10.);
    vec3 tint=mix(vec3(.41,.74,1.),vec3(1.,.69,.65),aLight.y);
    float sparkle=.73+.27*sin(uTime*(.82+aLight.y)+position.z*263.);
    vTint=tint*(.39+4.2*k)*sparkle*smoothstep(.112,.289,position.y);
  }
`
export const starFragment = /* glsl */ `
  varying vec3 vTint;
  void main(){
    vec2 q=gl_PointCoord-.5;
    float d=dot(q,q);
    gl_FragColor=vec4(vTint*(exp(-56.*d)+.12*exp(-13.*d)),1.);
  }
`

export const lanternVertex = /* glsl */ `
  uniform float uTime, uHeart;
  attribute vec4 aOrigin,aPhase;
  varying vec3 vP;
  varying vec2 vLife;
  void main(){
    float a=aPhase.y, m=aPhase.w;
    float t=uTime;
    float height=mod(aOrigin.y+t*aPhase.z,aPhase.x);
    float age=t-uHeart;
    float surge=smoothstep(.0,.92,age)*(1.-smoothstep(1.52,5.7,age));
    float life=smoothstep(.0,.83,height)*(1.-smoothstep(.88,1.,height/aPhase.x));
    vec3 center=aOrigin.xyz;
    center.y=height+.18*sin(a+t*.81)+.39*surge;
    center.x+=.78*sin(a+t*.28)+.037*height;
    center.z+=.45*sin(t*.39+a);
    float angle=a+.23*sin(t*.37+a);
    vec3 p=position;
    p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
    float tilt=.12*sin(a+t*.82)+.109*cos(a);
    p.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.xy;
    vec4 mv=viewMatrix*vec4(center,1.);
    float arc=distance(normalize(center-cameraPosition),normalize(vec3(-.395,.349,-.85)));
    float phase=smoothstep(.062,.115,arc);
    float scale=aOrigin.w*life*phase;
    float flicker=.92+.053*sin(t*3.71+a)+.02*cos(t*6.9+m)+surge*.81;
    float air=1.-.65*smoothstep(12.,99.,length(mv.xyz));
    vLife=vec2(flicker*air*life*phase,m);
    vP=position;
    #ifdef HALO
      mv.xy+=position.xy*scale*2.25;
      mv.y-=.13*scale;
    #else
      mv.xyz+=mat3(viewMatrix)*(p*scale);
    #endif
    gl_Position=projectionMatrix*mv;
  }
`

export const lanternFragment = /* glsl */ `
  varying vec3 vP;
  varying vec2 vLife;
  void main() {
    vec3 tint=mix(vec3(1.,.079,.009),vec3(1.,.31,.058),vLife.y);
    #ifdef HALO
      float r=dot(vP.xy,vP.xy);
      gl_FragColor=vec4(tint*vLife.x*(.34*exp(-27.*r)+.065*exp(-5.*r)),1.);
    #else
      float h=vP.y+.50;
      float flame=exp(-4.62*distance(vP,vec3(0.,-.30,0.)));
      float stripe=.91+.096*cos(93.*vP.y);
      float seam=pow(abs(sin(2.*atan(vP.z,vP.x))),11.);
      float folds=(1.-.34*seam)*stripe;
      float rim=smoothstep(.004,.043,h)*(1.-smoothstep(.94,1.02,h));
      vec3 c=tint*folds*(.17+1.39*rim*(1.-.82*h));
      c+=flame*vec3(10.,4.2,.77);
      gl_FragColor=vec4(c*vLife.x,1.);
    #endif
  }
`

/** 小灯沿秋千的绳索盘旋，萤火从草间聚到树梢。 */
export function fireflies() {
  const p:number[] = [], lights:number[] = []
  const rng=createRng(2512)
  for(const seat of [1.44,2.48]) {
    for(const side of [-1,1]) {
      for(let k=0; k<31; k++) {
        const h=.79+k*.102, a=1.19*k
        const x=3.6+(seat+side*.37-4.46)*1.29
        p.push(x+.037*Math.sin(a),.095+1.12*h,-10.298+.037*Math.cos(a))
        lights.push(0,rng(),(3.9-h)/3)
      }
    }
  }
  for(let i=0;i<710;i++) {
    const a=rng()*Math.PI*2, r=Math.pow(rng(),.6)*12
    p.push(Math.cos(a)*r,.4+rng()**1.54*1.29,Math.sin(a)*r-3.)
    lights.push(1,rng(),rng())
  }
  for(let i=0;i<1950;i++) {
    const b=Math.pow(rng(),2.35)
    p.push(rng(),b*(rng()-.5),b*(rng()-.5))
    lights.push(2,rng(),rng())
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setAttribute('aGlow',new Float32BufferAttribute(lights,3))
  return g
}

export const fireflyVertex = /* glsl */ `
  uniform float uPixels, uTime, uHeart;
  attribute vec3 aGlow;
  varying vec3 vRadiance;
  varying float vBlur;
  void main() {
    vec3 p=position;
    float t=uTime;
    float phase=aGlow.y*6.283;
    float life=.69+.31*sin(1.46*t+phase);
    float size=.178;
    vec3 amber=vec3(3.73,1.73,.36);
    vec3 color=amber;
    if(aGlow.x<.5){
      p.z+=aGlow.z*.107*sin(1.61*t+step(2.,p.x)*.76);
    } else if(aGlow.x<1.5) {
      p+=vec3(cos(.74*t+phase),sin(t*.82+p.x+phase)*.47,sin(.65*t+p.z+phase))*.34;
      size=.051+.11*aGlow.y;
      color=mix(vec3(.11,.38,.89),amber,smoothstep(.51,.61,aGlow.z));
      life*=.78+.42*cos(2.51*t+2.18*phase);
    } else {
      float g=fract(position.x+t*(.032+.011*aGlow.z));
      float a=g*9.17-.72;
      float r=6.27-4.71*g+position.y*1.35;
      p=vec3(3.6-r*cos(a),.69+g*g*6.4+position.z*2.,-10.8+r*sin(a));
      p.y+=.21*sin(a*2.33+.8*t)+.049*sin(phase+t*1.7);
      float pulse=1.-smoothstep(.0,4.,t-uHeart);
      color=mix(amber,vec3(3.4,.71,.55),g);
      life*=smoothstep(.0,.16,g)*(1.-smoothstep(.77,1.,g))*(.46+.59*pulse);
      size=.059+.116*aGlow.z;
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    vBlur=1.-smoothstep(.49,3.61,-mv.z);
    vRadiance=color*life*smoothstep(.26,.97,-mv.z);
    gl_PointSize=clamp(size*uPixels/max(1.34,-mv.z),2.,86.);
  }
`
export const fireflyFragment = /* glsl */ `
  varying vec3 vRadiance;
  varying float vBlur;
  void main(){
    vec2 q=gl_PointCoord-.5;
    float r=dot(q,q);
    float glow=exp(-618.*r)+.169*exp(-72.*r)+.036*exp(-16.*r);
    float soft=.019*(1.-smoothstep(.1,.19,r))+.038*exp(-61.*r);
    gl_FragColor=vec4(vRadiance*mix(glow,soft,vBlur),1.);
  }
`
