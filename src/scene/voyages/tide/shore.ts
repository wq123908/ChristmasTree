import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { createRng, valueNoise } from '../../../textures/canvasKit'

type V = Vector3
type Ink = [number,number,number]
const point = (x:number, y:number, z:number) => new Vector3(x,y,z)
const {sin,cos,PI} = Math
const tau = PI*2

// 岛屿、棕榈、帆船和双人躺椅共用一批顶点。发光的部分不随落日一起变暗。
export function buildShore() {
  const random = createRng(25122019)
  const pos:number[] = [], pigment:number[] = [], motion:number[] = []
  const timber: Ink = [.108,.048,.022], rope: Ink = [.028,.014,.009]
  const cloud: Ink = [.76,.565,.414], bulb: Ink = [5.5,2.27,.41]
  function vertex(v:V, c:Ink, k:number, move:number) {
    pos.push(v.x,v.y,v.z)
    pigment.push(c[0]*k,c[1]*k,c[2]*k)
    motion.push(move)
  }
  function tri(a:V,b:V,c:V,tint:Ink,k=1,move=0) {
    vertex(a,tint,k,move)
    vertex(b,tint,k,move)
    vertex(c,tint,k,move)
  }
  function quad(a:V,b:V,c:V,d:V,tint:Ink,k=1,move=0) {
    tri(a,b,c,tint,k,move)
    tri(a,c,d,tint,k,move)
  }
  function rod(a:V,b:V,r:number,col:Ink,r2=r,n=6) {
    const axis=b.clone().sub(a).normalize()
    const u=axis.clone().cross(Math.abs(axis.y)>.8 ? point(1,0,0) : point(0,1,0)).normalize()
    const v=axis.clone().cross(u)
    const ring=(p:V,rad:number,i:number)=>p.clone().addScaledVector(u,rad*cos(i*tau/n)).addScaledVector(v,rad*sin(i*tau/n))
    for(let j=0;j<n;j++) {
      quad(ring(a,r,j),ring(b,r2,j),ring(b,r2,j+1),ring(a,r,j+1),col,.72+.26*cos(j*tau/n))
    }
  }
  function palm(x:number,z:number,h:number,lean:number,detail:boolean){
    const curve=(f:number)=>point(x+lean*f*f, -.22+h*f + Math.max(0,z-8)*.13,z-.21*sin(f*PI))
    const pieces=detail?26:7
    for(let j=0;j<pieces;j++){
      const t=j/pieces, r=h*(.032-.015*t)
      rod(curve(t),curve(t+1/pieces),r,timber,r*.84,detail?9:5)
    }
    const origin=curve(1)
    for(let i=0;i<(detail?17:10);i++){
      const a=i*2.4+random()*.23
      const dir=point(cos(a),0,sin(a)), tangent=point(-sin(a),0,cos(a))
      const size=h*(.32+.22*random())
      const bend=random()*(z<0?.75:.94)
      const branch=(t:number)=>origin.clone().addScaledVector(dir,t*size)
        .add(point(0,size*(t*.63-t*t*(.48+bend)),0))
      const leaf:Ink=[.023+random()*.014,.068+random()*.032,.037+random()*.012]
      const count=detail?18:6
      for(let j=0;j<count;j++){
        const t=j/count, start=branch(t), next=branch((j+1)/count)
        if(detail) rod(start,next,.012*(1-.75*t),[.09,.074,.021],.01*(1-.78*t),3)
        for(const side of [-1,1]){
          const w=size*(.12+.04*random())*Math.sqrt(sin(PI*(.03+.95*t)))
          const f=t+(.5+random())*.065
          const tip=branch(f).addScaledVector(tangent,side*w)
          tip.y-=w*(.74+.67*random())
          const edge=tip.clone().lerp(start,.26).addScaledVector(dir,-size*.029)
          edge.y+=w*.22
          const k=.48+random()*.74
          tri(start,next,tip,leaf,k,1)
          tri(tip,edge,start,leaf,k*.78,1)
        }
      }
    }
  }
  // 两侧岬角之间留给航行的帆船和日落。
  for (const [x,z,w,h] of [[-39,-32,22,6.6],[43,-39,25,8.7],[-57,-18,21,7.8],[61,-13,26,6.8],[27,18,13,14],[-35,21,17,13],[0,39,33,17],[-76,-102,41,7.3],[87,-106,59,6.3]]){
    const peak=(a:number,t:number)=>{
      const r=(1.-t*.89)*(.9+.08*sin(3*a)+.09*cos(11*a))
      const u=x+w*r*cos(a),v=z+w*.61*r*sin(a)
      const crag=valueNoise(u*.4,v*.4)*.39+valueNoise(u*1.9,v*1.9)*.17+valueNoise(u*6.,v*6.)*.08
      return point(u,-1.65+h*(Math.pow(t,.69)*(.68+.28*sin(5*a)+.17*cos(7*a))+crag*Math.pow(t,.19)),v)
    }
    // 相邻山脊复用采样，避免为每个三角形重复计算高度噪声。
    const ridge=(j:number)=>Array.from({length:17},(_,row)=>peak(j/154*tau,row/16))
    let left=ridge(0)
    for(let j=0;j<154;j++){
      const right=ridge(j+1)
      for(let row=0;row<16;row++){
        quad(left[row],right[row],right[row+1],left[row+1],[.011,.016,.023],.42+.34*row/16+.38*random())
      }
      tri(left[16],right[16],point(x,h*.77,z),[.038,.048,.049])
      left=right
    }
  }
  ;[[-6.78,-.49,4.1,.58],[7.1,-.65,4.63,-.81],[-8,7,6.7,.94],[7.9,8,5,-2.1],
    [4.9,10.4,5.7,-1.4],[-4.7,10.9,6.3,1.3]].forEach(([x,z,h,l])=>palm(x,z,h,l,true))
  for(let i=0;i<28;i++){
    const a=PI*random()
    palm(18*cos(a),3.8+sin(a)*12,3.5+random()*4,random()*2.8-1.4,false)
  }
  // 帆面沿中缝鼓起，一高一低两片风帆。
  const sx=6, sz=-29
  const mast=point(sx,-.43,sz)
  const deck=point(sx,.61,sz)
  rod(mast,point(sx,6.1,sz),.038,rope)
  rod(point(sx,6.08,sz),point(sx,6.3,sz),.085,bulb)
  for(const side of [-1,1]){
    const gunwale=point(sx+side*3.8,.82,sz)
    quad(mast,deck,gunwale,point(sx+side*2.9,-.42,sz),[.013,.016,.021])
    for(let j=0;j<4;j++){
      const x=sx+side*(.37+j*.58)
      rod(point(x,.48,sz+.02),point(x,.57,sz+.02),.079,bulb)
    }
    const top=point(sx+side*.08,side===1?5.9:4.33,sz)
    const sail=(t:number)=>point(sx+side*(.22+(side===1?2.61:3.13)*t),1.01+.47*t*t,sz+sin(PI*t)*.62)
    for(let j=0;j<18;j++){
      tri(top,sail(j/18),sail((j+1)/18),cloud,.07+.13*sin((j+1)*PI/21))
    }
    rod(point(sx,5.89,sz),gunwale,.019,rope)
  }
  tri(point(sx,6.07,sz),point(sx,5.77,sz),point(sx-.94,5.68,sz),[.58,.042,.01],1,1)
  // 走回岸边能看到一对躺椅和暖色串灯。
  for(const side of [-1,1]){
    const chair=(x:number,y:number,z:number)=>point(side*.81+x,.425+y,9+z)
    const path=[[-.88,.36],[-.24,.34],[.19,.29],[.72,1.04]]
    for(const x of [-.372,.372]){
      rod(chair(x,-.06,-.58),chair(x,.4,.26),.032,timber)
      rod(chair(x,-.06,.54),chair(x,.4,-.52),.032,timber)
      rod(chair(x,.55,-.36),chair(x,.55,.43),.041,timber)
      rod(chair(x,.37,-.28),chair(x,.55,-.28),.026,timber)
      for(let i=1;i<path.length;i++)rod(chair(x,path[i-1][1],path[i-1][0]),chair(x,path[i][1],path[i][0]),.034,timber)
    }
    for(let i=1;i<path.length;i++)for(let j=0;j<13;j++){
      const stripe=(k:number,m:number)=>chair((k-6.5)*.056,path[m][1],path[m][0])
      quad(stripe(j,i-1),stripe(j+1,i-1),stripe(j+1,i),stripe(j,i),j%2?cloud:[.35,.133,.081])
    }
    rod(point(side*3.15,.3,9.73),point(side*3.15,3.28,9.73),.042,timber)
  }
  function string(t:number){return point(-3.15+t*6.3,3.24-.69*sin(t*PI),9.73)}
  for(let i=0;i<18;i++){
    const a=string(i/18)
    rod(a,string((i+1)/18),.007,rope)
    rod(a,a.clone().add(point(0,-.087,0)),.008,rope)
    rod(a.clone().add(point(0,-.087,0)),a.clone().add(point(0,-.161,0)),.035,bulb,.021)
  }
  // 两只海鸥共享岸景批次，在局部坐标中展开飞羽，着色器里按航向摆动。
  for(const bird of [2,3]) {
    const feather:Ink=[.117,.074,.081]
    const body=point(0,0,-.17), head=point(0,.041,-.37)
    for(const side of [-1,1]) {
      const breast=point(side*.061,.003,-.083)
      tri(head,breast,point(0,-.056,-.096),feather,1,bird)
      tri(head,breast,point(0,.072,-.096),feather,1.1,bird)
      tri(breast,point(0,-.056,-.096),point(0,0,.21),feather,.7,bird)
      tri(body,point(.111*side,.031,.33),point(0,.009,.28),feather,.8,bird)
      const elbow=point(.34*side,.095,-.179), wrist=point(.49*side,.087,-.124)
      const edge=point(.35*side,.074,.076)
      quad(body,elbow,edge,point(0,0,.149),feather,1,bird)
      tri(elbow,wrist,edge,feather,.71,bird)
      for(let j=0;j<5;j++){
        tri(wrist,edge,point((.796-j*.047)*side,.013,.09+.026*j),feather,.33,bird)
      }
    }
  }
  const geom=new BufferGeometry()
  geom.setAttribute('position',new Float32BufferAttribute(pos,3))
  geom.setAttribute('aTint',new Float32BufferAttribute(pigment,3))
  geom.setAttribute('aMotion',new Float32BufferAttribute(motion,1))
  return geom
}
