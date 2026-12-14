import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Vector3 } from 'three'
import { createRng, valueNoise } from '../../../textures/canvasKit'
import { lanterns, constellations, fireflies } from './lanterns'

const { PI, sin, cos, abs, sqrt } = Math
const TAU = PI * 2
type RGB = [number, number, number]
const V = Vector3
const treeX = 4.46, treeZ = -7.9
const ease = MathUtils.smoothstep

// 共享高程，种子和花的根部与草甸对齐，中心浅谷为可漫步的平地。
function elevation(x: number, z: number) {
  const r = Math.hypot(x, z - 1)
  if (r <= 7.5) return 0
  const t = ease(r, 7.5, 34)
  return t * (1.1 + 1.23 * cos(.21*x+.16*z) + 1.02 * sin(.41*x-.24*z) + 2.9*valueNoise(.073*x,.074*z))
    + ease(r, 32, 84) * (2 + 4 * valueNoise(x*.047,z*.041))
    + .105 * ease(r, 7.7, 14) * valueNoise(.65*x,.65*z)
}

function ground() {
  const count = 164
  const p = [], index = []
  const span = (i: number) => {
    const s = i * 2 / count - 1
    return 19*s + 68*s**5
  }
  for (let y=0; y<=count; y++) for (let x=0; x<=count; x++) {
    const u = span(x), v = span(y), k = p.length / 3
    p.push(u, elevation(u,v), v)
    if (x < count && y < count) index.push(k,k+count+1,k+1, k+1,k+count+1,k+count+2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// 每棵花共用一块弯曲的茎、成对的披针叶和一圈独立花瓣。
function flowerShape() {
  const g = new InstancedBufferGeometry()
  const p: number[] = [], i: number[] = []
  const vertex = (x: number, y: number, z: number) => p.push(x,y,z)
  for (const t of [0,.51,1]) {
    const k = p.length / 3
    vertex(-.004,t,0)
    vertex(.004,t,0)
    if (t) i.push(k-2,k-1,k,k-1,k,k+1)
  }
  for (const s of [-1,1]) {
    const k = p.length / 3
    const t = .4 + .14*s
    vertex(0,t,0)
    vertex(.075*s,t+.11,-.024)
    vertex(.055*s,t+.14,.022)
    vertex(.147*s,t+.18,.026)
    i.push(k,k+1,k+2,k+1,k+2,k+3)
  }
  // y>1 标记花瓣，坐标转入向上倾斜、随风摇摆的花盘空间。
  const center = p.length/3
  vertex(0,1.96,0)
  for (let j=0;j<8;j++) {
    const k = p.length / 3
    const a = j * TAU / 8
    for (const [r,ang,h] of [[.18,-.39,-.01],[.78,-.43,.06],[1,-.21,.18],[.98,.21,.245],[.78,.43,.09],[.18,.39,-.01]]) {
      vertex(r*cos(a+ang), 2+h, r*sin(a+ang))
    }
    i.push(center,k,k+5, k,k+1,k+5, k+5,k+1,k+4, k+4,k+1,k+2, k+2,k+3,k+4)
  }
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setIndex(i)
  return g
}

function seeds() {
  const rand = createRng(724)
  const flowers = flowerShape(), stalks = new InstancedBufferGeometry()
  stalks.setAttribute('position',new Float32BufferAttribute([
    -.013,0,0, .013,0,0, .009,.61,.015, -.009,.61,.015, 0,1,.086,
  ],3))
  stalks.setIndex([0,1,2,0,2,3,2,3,4])
  const flowersCount = 20700, grassCount = 51000
  const f: number[] = [], distant: number[] = []
  const grassRoots = new Float32Array(3*grassCount), grassTraits = new Float32Array(3*grassCount)
  for (let j=0; j<flowersCount + grassCount; j++) {
    const flower = j < flowersCount
    const a = rand()*TAU
    const r = (flower ? 32 : 18) * rand()**.69
    const x = cos(a)*r, z = sin(a)*r+1
    const patch = valueNoise(.59*x,.59*z,19)
    const path = abs(x-.86*sin(z*.67)+.48*valueNoise(x,z))
    const gap = .21 + .79 * ease(path,.025,.72)
    const y = elevation(x,z) - .01
    if (flower) {
      if (rand() > (.45 + patch*.84)*gap) continue
      const seed = rand()
      const tint = valueNoise(.47*x,.43*z,8)*.54+.46*rand()
      const size = (.49 + rand()*.41 + .18*patch)*(.56+.44*gap)
      if (r < 12.8) f.push(x,y,z,seed,size,tint)
      else distant.push(x,y+size,z,tint)
    } else {
      const h = (.16 + .25*rand()+.19*patch)*(.32+.68*gap)
      const k=(j-flowersCount)*3
      grassRoots[k]=x
      grassRoots[k+1]=y
      grassRoots[k+2]=z
      grassTraits[k]=rand()
      grassTraits[k+1]=h
      grassTraits[k+2]=rand()
    }
  }
  // 额外一圈花在指尖附近展开。
  for (let n=0;n<84;n++) {
    const r=sqrt(rand())*.82, a=rand()*TAU
    f.push(r*cos(a),0,r*sin(a),rand(),-1.1+.52*rand(),.18+.66*rand())
  }
  stalks.setAttribute('aRoot',new InstancedBufferAttribute(grassRoots,3))
  stalks.setAttribute('aTraits',new InstancedBufferAttribute(grassTraits,3))
  stalks.instanceCount = grassCount
  flowers.setAttribute('aRoot',new InstancedBufferAttribute(new Float32Array(f.filter((_,k)=>k%6<3)),3))
  flowers.setAttribute('aTraits',new InstancedBufferAttribute(new Float32Array(f.filter((_,k)=>k%6>=3)),3))
  flowers.instanceCount = f.length/6
  return { flowers, stalks, distant }
}

function orchard() {
  const rng = createRng(2019)
  const knots = createRng(2724)
  const p: number[] = [], color: number[] = [], inds: number[] = []
  const sprays: number[] = []
  const wood: RGB = [.111, .046, .036], string: RGB = [.54,.34,.153]
  const up = new V(0,1,0), light = new V(-.46,.44,-.84).normalize()
  const ring = (v: Vector3, n: number, tint: RGB, sway: number) => {
    p.push(...v.toArray())
    color.push(tint[0]*n,tint[1]*n,tint[2]*n,sway)
  }
  function stick(points: number[][], tint: RGB, sides = 7, swing = false) {
    let previous: Vector3 | undefined
    let path=points
    if(!swing && points.length>=3) {
      const curve=new CatmullRomCurve3(points.map(([x,y,z])=>new V(x,y,z)))
      const subdivision=sides<7 ? 2 : 4
      path=curve.getPoints((points.length-1)*subdivision).map((v,k)=>{
        const t=k/subdivision, m=Math.floor(t), w=t-m
        const r=points[m][3]*(1-w)+(points[m+1]?.[3]??0)*w
        const bend=Math.min(sides>=11?.017:.061,r*.52)*Math.sin(Math.PI*w)
        return [v.x+bend*Math.sin(k*4.),v.y+bend*Math.cos(k*4.),v.z,r]
      })
    }
    for (let j=0;j<path.length;j++) {
      const [x,y,z,r] = path[j]
      const dir = new V().fromArray(path[Math.min(path.length-1,j+1)])
        .sub(new V().fromArray(path[Math.max(0,j-1)])).normalize()
      const axis = new V().crossVectors(previous ?? (abs(dir.y)>.93 ? new V(0,0,1) : up),dir).normalize()
      const other = new V().crossVectors(dir,axis)
      previous = other
      const pos = new V(x,y,z)
      const base = p.length / 3
      for (let i=0;i<sides;i++) {
        const a = TAU*i/sides
        const n = axis.clone().multiplyScalar(cos(a)).addScaledVector(other,sin(a))
        const lit = .31 + .18*knots() + Math.max(0,n.dot(light))*2.04
        const radius=swing ? r : r*(1+(sides>=11?.07:.18)*(knots()-.5))
        ring(pos.clone().addScaledVector(n,radius),lit,tint,swing ? (3.9-y)/3 : 0)
        if (j) {
          const l = base+i, m = base+(i+1)%sides
          inds.push(l,l-sides,m, m,l-sides,m-sides)
        }
      }
    }
  }
  const rootY = elevation(treeX,treeZ)
  stick([[4.43,rootY-.25,-7.95,.68],[4.43,.62,-7.85,.43],[4.39,1.37,-7.89,.36],
    [4.37,2.33,-7.79,.315],[4.21,3.21,-7.73,.27],[4.38,3.94,-7.82,.21],[4.85,4.74,-7.95,.095]],wood,16)
  for (let j=0;j<9;j++) {
    const a = j*TAU/9
    stick([[4.45,.98,-7.85,.22],[4.45+.41*cos(a),.29,-7.85+.41*sin(a),.17],
      [4.45+1.1*cos(a),0,-7.85+1.1*sin(a),.05]],wood)
  }
  // 横桠承担两副绳索，花枝沿树冠自然分叉。
  stick([[4.23,3.03,-7.74,.22],[3.54,3.64,-7.45,.19],[2.68,3.85,-7.26,.144],
    [1.94,3.92,-7.25,.125],[.99,3.94,-7.22,.108],[.11,4.38,-7.46,.065],[-.39,4.81,-7.63,.017]],wood,11)
  for (const cx of [1.44,2.48]) {
    for (const side of [-1,1]) {
      const x = cx + side*.37
      stick([[x,4.01,-7.24,.019],[x,2.04,-7.24,.016],[x,.72,-7.24,.016]],string,6,true)
      for (const back of [-1,1]) {
        stick([[x,1.07,-7.24,.014],[x,.72,-7.24+back*.18,.014]],string,5,true)
      }
    }
    for (let k=-1;k<=1;k++) {
      const z = -7.24+.148*k
      stick([[cx-.435,.718,z,.08],[cx+.435,.718,z,.08]],[.44,.19,.071],7,true)
    }
  }
  function spray(x: number,y: number,z: number, size: number) {
    for (let i=0;i<237;i++) {
      const a = TAU*rng(), h = 2*rng()-1, r = Math.cbrt(rng())
      const s = size*r*Math.sqrt(1-h*h)
      const u = cos(a)*s, v = sin(a)*s, w = h*size*r*.64
      const backlit = .5 + .5 * (w*.88 - .49*u - .55*v) / size
      sprays.push(x+u,y+w,z+v, .20+.55*backlit+.25*rng())
    }
  }
  for (let branch=0;branch<17;branch++) {
    const a = branch*2.4
    const r = 1.8 + 1.45*rng()
    const bottom = 2.36 + rng()*1.43
    const height = 4.33 + rng()*.75 - (r-2.55)*.64
    const x = treeX + r*cos(a), z = treeZ + r*sin(a)
    const kink=.44*knots()-.18
    stick([[4.37,bottom,-7.8,.113],[treeX+(x-treeX)*.41+.21*kink,bottom+.49+kink,(z+treeZ)*.5,.078],
      [treeX+(x-treeX)*.75+kink,height-.86,z+.3*kink,.052],[x,height-.41,z,.037],[x+.11,height+.11,z-.03,.013]],wood)
    for (let j=0;j<5;j++) {
      const t = a - 1.95 + j*.95
      const l = .24+rng()*1.54
      const bx = x+l*cos(t), bz = z+l*sin(t), by = height-.18 + rng()*.75
      stick([[x,height-.4,z,.051],[(x+bx)*.5,by-.31,(z+bz)*.5,.026],[bx,by,bz,.009]],wood,5)
      spray(bx,by+.24,bz,.51+rng()*.59)
      if(knots()<.57) {
        const drop=.32+knots()*.86, reach=.17+.36*knots()
        const tipX=bx+reach*cos(t), tipZ=bz+reach*sin(t)
        stick([[bx,by,bz,.021],[(bx+tipX)*.5,by-drop*.25,(bz+tipZ)*.5,.014],[tipX,by-drop,tipZ,.004]],wood,4)
        spray(tipX,by-drop,tipZ,.21+knots()*.33)
      }
    }
  }
  for (let k=0;k<17;k++) spray(4.23+1.82*cos(k*2.37)*rng(),5.84+1.14*rng(),-7.9+1.72*sin(k*2.37),.8+rng()*.4)
  // 高大的花树在山谷另一侧，秋千有两席，树冠向两边延展。
  for(let i=0;i<p.length;i+=3) {
    p[i]=3.6+(p[i]-treeX)*1.29
    p[i+1]=.095+p[i+1]*1.12
    p[i+2]=-10.8+(p[i+2]-treeZ)*.76
  }
  for(let i=0;i<sprays.length;i+=4){
    sprays[i]=3.6+(sprays[i]-treeX)*1.29
    sprays[i+1]=.095+sprays[i+1]*1.12
    sprays[i+2]=-10.8+(sprays[i+2]-treeZ)*.76
  }
  // 暮色里的柏树错落成行，中间给月光留一个开口。
  for (let k=0;k<250;k++) {
    const a = k*2.4
    const r = 26+rng()*45
    const x = r*sin(a), z = -r*cos(a)
    if (z < 0 && abs(x-.43*z)<.19*r) continue
    const h = elevation(x,z)
    const size = .88+2.53*rng()
    const radius = size*(.119+.092*rng())
    const bend=.07*(rng()-.5)
    const tint: RGB=[.037,.067+.049*rng(),.035]
    for (let j=0; j<9;j++) {
      const t = j/8
      const width = radius*(.016+.98*sin(PI*(t**.77))**.69)
      const base = p.length/3
      for(let n=0;n<7;n++){
        const rot=n*TAU/7+.22*j
        const scale=width*(.44+1.21*rng())
        const pos=new V(x+scale*cos(rot)+t*t*bend*size,h-.24+size*t,z+scale*sin(rot))
        ring(pos,.48+.53*rng()+.82*Math.max(0,-sin(rot)),tint,0)
        if (j) {
          const l=base+n, m=base+(n+1)%7
          inds.push(l,l-7,m,m,l-7,m-7)
        }
      }
    }
  }
  const branches = new BufferGeometry()
  branches.setAttribute('position',new Float32BufferAttribute(p,3))
  branches.setAttribute('aInk', new Float32BufferAttribute(color,4))
  branches.setIndex(inds)
  branches.computeVertexNormals()
  return { branches, sprays }
}

function particles(data: number[]) {
  const g = new BufferGeometry()
  const xyz: number[] = [], seed: number[] = []
  for (let i=0;i<data.length;i+=4) {
    xyz.push(data[i], data[i+1], data[i+2])
    seed.push(data[i+3])
  }
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('aSeed',new Float32BufferAttribute(seed,1))
  return g
}

function nightMist() {
  const g = new InstancedBufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  const layers:number[] = []
  const rand=createRng(1888)
  for(const [radius,count] of [[6,8],[12,13],[21,18],[36,24]]) {
    for(let i=0;i<count;i++){
      const a=TAU*(i+rand()*.34)/count, r=radius*(.82+.36*rand())
      const x=r*cos(a), z=r*sin(a)
      const y=elevation(x,z)+.35+rand()*(.39+.042*r)
      layers.push(x,y,z,(2.34+r*.22)*(.77+rand()*.54))
    }
  }
  g.setAttribute('aMist',new InstancedBufferAttribute(new Float32Array(layers),4))
  g.instanceCount=layers.length/4
  return g
}

// 黑脉金斑蝶的左右翅独立扇动。
function butterflies() {
  const p:number[] = [], index:number[] = []
  for(let n=0;n<14;n++) for(const side of [-1,1]) {
    const i=p.length/3
    p.push(0,-1,n*2+(side+1)/2, side,-1,n*2+(side+1)/2,
      side,1,n*2+(side+1)/2, 0,1,n*2+(side+1)/2)
    index.push(i,i+1,i+2,i,i+2,i+3)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setIndex(index)
  return g
}

function valley() {
  const { branches, sprays } = orchard()
  const { flowers, stalks, distant } = seeds()
  const rand = createRng(2026)
  const motion: number[] = []
  for (let i=0; i<1750; i++) motion.push(rand(), rand(), rand(), i/1750)
  return { ...lanterns(), stars: constellations(), lights: fireflies(), ground: ground(), flowers, stalks, branches, butterflies: butterflies(), crown: particles(sprays),
    field: particles(distant), petals: particles(motion), mist: nightMist() }
}

let cache: ReturnType<typeof valley> | undefined
export const valleyGeometry = () => cache ??= valley()
