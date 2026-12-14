import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { createRng, fbm, valueNoise } from '../../../textures/canvasKit'

const { sin,cos,abs,PI,pow }=Math
const tau=PI*2
type Pos=[number,number,number]
const drift=(p:Pos,angle:number,r:number,h:number):Pos=>[p[0]+cos(angle)*r,p[1]+h,p[2]+sin(angle)*r]

// 0 山岩，1 草地，2 树干，3 叶，4 花，5 草尖，6 小花，7 垂藤
class Stones {
  points:number[]=[]
  palette:number[]=[]
  triangles:number[]=[]
  add([x,y,z]:Pos,kind:number,seed:number,weight=0) {
    this.palette.push(kind,seed,weight)
    this.points.push(x,y,z)
    return this.points.length/3-1
  }
  stitch(k:number,w:number) {
    this.triangles.push(k,k-1,k-w,k-1,k-w-1,k-w)
  }
  make(){
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.points,3))
    geo.setAttribute('aInfo',new Float32BufferAttribute(this.palette,3))
    geo.setIndex(this.triangles)
    return geo
  }
}

export function islands(){
  const random=createRng(251219)
  const batch=new Stones(), falls=new Stones()
  const blossoms:number[]=[], clusters:number[]=[], leaves:number[]=[]
  const leafRand=createRng(2512)
  const point=new Vector3(),side=new Vector3(),rise=new Vector3(),one=new Vector3(),up=new Vector3(0,1,0)
  function branch(a:Pos,b:Pos,r0:number,r1:number,kind=2){
    point.fromArray(a); one.fromArray(b).sub(point).normalize()
    side.crossVectors(one,up)
    if(side.lengthSq()<.001) side.set(1,0,0)
    side.normalize();rise.crossVectors(one,side)
    for(let j=0;j<6;j++) {
      const t=tau*j/5
      for(const i of [0,1]){
        const r=(i?r1:r0)
        point.fromArray(i?b:a).addScaledVector(side,cos(t)*r).addScaledVector(rise,sin(t)*r)
        const k=batch.add(point.toArray(),kind,random(),i)
        if(j && i) batch.stitch(k,2)
      }
    }
  }
  // 从枝头长出松散的树冠，每一簇都保留空间厚度，走到树下也能看见漏下的天光。
  function crown(p:Pos,width:number,kind:number,near:boolean){
    const h=width*(.37+leafRand()*.23)
    const tint=leafRand()
    const count=near?272:34
    for(let i=0;i<count;i++){
      const a=i*2.3999
      const v=leafRand()*2-1
      const r=width*Math.cbrt(leafRand())*(1.08+.14*sin(3*a+1.7*p[0]))
      const q=drift(p,a,r*Math.sqrt(1-v*v),h*v+.087*width*sin(a*4))
      const size=width*(near?.096+.2*leafRand():.36+.47*leafRand())
      const exposure=.38+.26*v+.13*cos(a+1.1)+.18*tint+.19*leafRand()
      clusters.push(...q)
      leaves.push(kind,size,exposure)
    }
  }
  function tree(base:Pos,height:number,pink:boolean,near=false){
    const angle=random()*tau
    const shoulder=drift(base,angle,.112*height,height*.29)
    const trunk=drift(shoulder,angle+2.2,.098*height,height*.21)
    branch(base,shoulder,height*.058,height*.032)
    branch(shoulder,trunk,height*.032,height*.019)
    if(near)for(let j=0;j<8;j++)branch(drift(base,j*.79,.02*height,.09*height),drift(base,j*.79,.15*height,-.04*height),height*.04,.002)
    const n=near?10:5
    for(let i=0;i<n;i++){
      const a=i*2.3999+angle,f=i/n
      const fork=f>.3?trunk:shoulder
      const bend=drift(fork,a,height*(.21-.13*f),height*(.09+.16*f+random()*.12))
      const tip=drift(bend,a+.42,height*(.23-.16*f),height*(.029+.08*f))
      branch(fork,bend,height*.019,height*.011)
      branch(bend,tip,height*.011,height*.005)
      if(near) {
        for(let j=0;j<5;j++){
          const twig=drift(tip,a+j*1.71,height*(.069+.05*random()),height*(random()*.16-.06))
          branch(tip,twig,.041,.012)
          crown(twig,height*(.095+.06*random()),pink?4:3,true)
          if(pink) blossoms.push(...twig)
        }
      } else crown(tip,height*(.2+.11*random()),pink?4:3,false)
    }
  }

  function stone(base:Pos,r:number,depth:number,home=false){
    const distant=Math.hypot(base[0],base[2])>49
    const n=home?108:distant?32:r>3?80:44
    const rows=home?9:distant?5:r>3?11:7
    const s=base[0]+base[2]*.4
    const lobes=(a:number)=>home?1+.054*sin(a*5)+.018*cos(a*13):
      .83+.076*cos(a*5+s)+.051*sin(a*9)+.29*valueNoise(s+4*sin(a),4*cos(a))
    for(let top=0;top<2;top++){
      for(let i=0;i<=rows;i++) {
        const u=i/rows
        for(let j=0;j<=n;j++){
          const a=tau*j/n, d=lobes(a)
          const stone=fbm(s+5*sin(a),5*cos(a)+(top?1-u:u)*4,3,26)
          const tooth=abs(sin(a*11+1.8*stone))
          const profile=top?u:(1-.24*u-.76*u*u)*(1+(-.12+.135*stone+.087*tooth)*sin(PI*u))
          const xz=drift(base,a,r*d*profile,0)
          if(home) xz[2]=base[2]+(xz[2]-base[2])*1.156
          const cap=home?-.05+.055*stone:(stone-.46)*.057*r
          if(top && i===0) xz[1]=base[1]-(home ? .028 : 0)
          else if(!top && i===rows) xz[1]=base[1]-depth
          else xz[1]+=top?cap:cap-depth*(u+.144*tooth*sin(PI*u)+.18*(stone-.5)*sin(PI*u))
          const k=batch.add(xz,top,stone,1-u)
          if(i && j) batch.stitch(k,n+1)
        }
      }
    }
    // 粗糙的裂面从苔藓边缘向下剥落。
    if(!home)for(let i=0;i<(distant?8:27);i++){
      const a=i*2.4
      const root=drift(base,a,r*lobes(a)*.91,.013*r)
      const end=drift(root,a,-.05*r,-r*(random()*.63+.15))
      branch(root,end,r*(.022+random()*.064),.005,0)
      if(i%3===0) {
        const l=r*(.13+random()*.35)
        const p=drift(root,a,r*.116,-r*.022)
        branch(drift(root,a,-.061*r,0),p,.04*r,.027*r,7)
        branch(p,drift(p,a+.2,.03*r,-l),.027*r,.003,7)
      }
    }
    return lobes
  }
  function waterfall(base:Pos,r:number,a:number,length:number){
    const seed=random()
    for(let i=0;i<=25;i++)for(let j=0;j<=8;j++) {
      const u=i/25, v=j/8-.5
      const center=drift(base,a,r*(1+.28*(1-Math.exp(-14*u))+.19*u),.055*r-length*u*u)
      const p=drift(center,a+PI*.5,r*v*(.23+.34*u*u),.015*r*cos(v*14))
      const k=falls.add(p,u,v+.5,seed)
      if(i&&j) falls.stitch(k,9)
    }
  }
  stone([0,0,1],6.56,10,true)
  tree([-6.03,-.05,1.32],4.12,true,true)
  tree([4.36,-.07,5.88],3.28,true,true)
  const archipelago:Pos[]=[
    [-34,-1,-23],[31,-1.84,-22],
    [28,.35,8],[-19,-.4,13],[-3,-4,21],[14,.16,29],[-4,-.33,37],
  ]
  for(const [i,p] of archipelago.entries()){
    const r=[6.7,5.95,6,3.25,2.87,5.64,5.1][i]
    const edge=stone(p,r,r*(2.75+.44*random()))
    const bias=Math.atan2(-p[2],-p[0])+(i%2===0?-.22:.25)
    if(i!==2) {
      waterfall(p,r*edge(bias),bias,19)
      if(r>4) waterfall(p,r*edge(bias-.32),bias-.32,18)
    }
    for(let j=0;j<7;j++){
      const u=drift(p,2.4*j+bias,r*random()*.69,-r*.029)
      tree(u,r*(j===0?.68:.15+random()*.15),j===0||j===4)
    }
  }
  for(let i=0;i<24;i++){
    const a=i*2.4
    if (sin(a)<-.14) continue
    const p:Pos=drift([0,0,0],a,52+random()*51,random()*9-5)
    const r=2.2+random()*6.7
    stone(p,r,r*(3+random()))
    for(let j=0;j<5;j++) crown(drift(p,2.4*j,r*.41,r*.096),r*(.16+random()*.22),3,false)
    if(i%4===0)waterfall(p,r,1.593-a,27)
  }
  for(let i=0;i<15100;i++){
    const a=random()*tau
    const u=i<6800?Math.sqrt(random()):.66+.34*Math.sqrt(random())
    const x=5.99*cos(a)*u,z=1+6.89*sin(a)*u
    const shade=valueNoise(x*1.7,z*1.7)
    const length=(.058+pow(u,4)*.29)*(.72+random()*.7+shade*.38)*(1-.87*Math.min(1,Math.max(0,(-z-1)*.5)))
    const w=.009+.021*random()
    const dx=length*(random()-.56)*.61, dz=length*(random()-.5)*.61
    const seed=.46*random()+.54*shade
    const k=batch.add([x-w*cos(a),-.065,z+w*sin(a)],5,seed)
    batch.add([x+w*cos(a),-.065,z-w*sin(a)],5,seed)
    batch.add([x+dx,length,z+dz],5,seed,1)
    batch.triangles.push(k,k+1,k+2)
    if(i%13===0 && u>.42){
      const rose=random()
      const size=.017+random()*.022
      for(let j=0;j<5;j++) {
        const b=tau*j/5
        const tip:Pos=[x+dx,length,z+dz]
        const q=batch.add(tip,6,1,1)
        batch.add(drift(tip,b-.48,size,.027),6,rose,1)
        batch.add(drift(tip,b+.48,size,.027),6,rose,1)
        batch.triangles.push(q,q+1,q+2)
      }
    }
  }
  const canopy=new BufferGeometry()
  canopy.setAttribute('position',new Float32BufferAttribute(clusters,3))
  canopy.setAttribute('aLeaf',new Float32BufferAttribute(leaves,3))
  return { ground:batch.make(), water:falls.make(), blossoms, canopy }
}
