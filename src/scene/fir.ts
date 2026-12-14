import * as THREE from 'three'
import { createRng, makeCanvas } from '../textures/canvasKit'

let needles: THREE.CanvasTexture | undefined

/** 一根冷杉枝的剪影。主茎、二级枝与末端新芽分别铺针，保留透光的负空间。 */
export function firSpray() {
  if (needles) return needles
  const { canvas, ctx } = makeCanvas(1024,512)
  const rng = createRng(122519)
  ctx.lineCap = 'round'
  function stroke(x: number,y: number,ex: number,ey: number,width: number,ink: string) {
    ctx.lineWidth = width
    ctx.strokeStyle = ink
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(ex,ey)
    ctx.stroke()
  }
  function twig(x: number,y: number,length: number,angle: number,order: number) {
    const dx = Math.cos(angle), dy = Math.sin(angle)
    stroke(x,y,x+dx*length,y+dy*length,[9,4,2][order],'#533f25')
    if (order < 2) {
      const n = order === 0 ? 16 : 5
      for (let i=0;i<n;i++) {
        for (const side of [-1,1]) {
          const t = (i+0.7+rng()*0.63)/(n+1)
          const scale = 0.54+0.46*Math.sin(Math.PI*(t+0.1))
          const len = Math.min(length*(1-t)*1.03, (order===0 ? 196 : 54)*scale*(0.72+rng()*0.44))
          twig(x+dx*t*length,y+dy*t*length,len,angle+side*(0.66+rng()*0.56),order+1)
        }
      }
    }
    for (let i=0;i<length*1.06;i++) {
      const t=rng()
      const sx=x+dx*t*length, sy=y+dy*t*length
      const a=angle+(rng() < 0.5 ? -1 : 1)*(0.18+rng()*1.17)*(1-t*0.43)
      const len=(16+19*rng())*(order===2 ? 0.85 : 1)
      const light=12+11*t+randomLight()+sx*0.005
      const ink='hsl('+(134+27*rng())+', '+(21+18*rng())+'%, '+light+'%)'
      stroke(sx,sy,sx+len*Math.cos(a),sy+len*Math.sin(a),1.25+rng()*1.9,ink)
      if(rng()<0.11) stroke(sx+len*0.53*Math.cos(a),sy+len*0.53*Math.sin(a),
        sx+len*Math.cos(a),sy+len*Math.sin(a),0.9,'rgba(191,209,153,.46)')
    }
  }
  function randomLight() { return 11*rng()-3 }
  twig(2,256,980,0,0)
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return needles=map
}

/** 两片有纵向弧度的交叉枝叶，沿枝干扭转。远近、俯视和侧视都有轮廓。 */
export function boughGeometry() {
  const p:number[]=[], uv:number[]=[], indices:number[]=[]
  for (const side of [-1,1]) {
    const base=p.length/3
    for (let i=0;i<=7;i++) {
      const t=i/7
      const twist=side*0.66 + Math.sin(t*4.1)*0.32-0.08
      for (const d of [-1,1]) {
        const w=d*0.214
        p.push(t,-0.048*Math.sin(t*Math.PI)+t*t*0.035+w*Math.sin(twist),w*Math.cos(twist))
        uv.push(t,(d+1)*0.5)
      }
      if (i===0) continue
      const k=base+i*2
      indices.push(k-2,k-1,k, k,k-1,k+1)
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** 窄绸带的垂坠与两侧捻转，边缘随光线变亮。 */
export function ribbonGeometry(radiusAt: (f:number)=>number, base:number, height:number) {
  const p:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let i=0;i<=340;i++) {
    const t=i/340
    const angle=t*4.45*Math.PI*2+0.6
    const f = 0.035+t*0.86 + Math.sin(angle*3+0.54)*0.034
    const twist=0.72*Math.sin(angle*2.1)+0.24*Math.cos(angle*3)
    for(let j=0;j<=4;j++) {
      const w=(j-2)*0.014*(1-t*0.43)
      const r=radiusAt(f)+0.028+Math.sin(angle*3.7)*0.032+
        w*Math.sin(twist)-w*w*7
      p.push(Math.cos(angle)*r,base+height*f+w*Math.cos(twist),Math.sin(angle)*r)
      uv.push(t*26,j/4)
      if (i>0&&j>0) {
        const k=i*5+j
        idx.push(k-6,k-5,k-1,k-5,k,k-1)
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
