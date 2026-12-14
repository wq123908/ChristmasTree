import * as THREE from 'three'
import { doorways, roomIds, rooms, type Rect } from '../data/apartment'
import { makeCanvas } from '../textures/canvasKit'
import { galleryLights, cinemaLights, rails } from './loungeCeiling'

const uvScale = 64
const width = 20
const depth = 13
const matWidth = width*uvScale
const matHeight = depth*uvScale
type Layer = 'ceiling' | 'wall' | 'floor' | 'occlusion'
type Batch = { material: THREE.Material; geometry: THREE.BufferGeometry }

/** 用第二组 UV 给吊顶、地面和墙漆分别铺上静态间接光，木纹的重复周期与光影分离。 */
function project(geometry: THREE.BufferGeometry, wall: boolean) {
  const {position, normal} = geometry.attributes
  const uv = new THREE.BufferAttribute(new Float32Array(position.count*2), 2)
  for (let i=0; i<position.count; i++) {
    const x=position.getX(i), z=position.getZ(i)
    if (wall) {
      // 图集的上两行对应客厅两面侧墙，其余房间沿用独立的第三行。
      const nx = normal.getX(i)
      const along = Math.abs(nx) > 0.5 ? z : x
      const row = Math.abs(x + 4) < 0.001 && nx > 0.5 ? 0 : Math.abs(x - 4) < 0.001 && nx < -0.5 ? 1 : 2
      uv.setXY(i, along / width + 0.5, (2 - row + 0.01 + 0.98 * position.getY(i) / 3.4) / 3)
    } else {
      uv.setXY(i, x/width+0.5, 1-(z+8.5)/depth)
    }
  }
  geometry.setAttribute('uv1',uv)
}

const textures = new Map<Layer,THREE.CanvasTexture>()
function lightMap(layer: Layer) {
  const cached = textures.get(layer)
  if (cached) return cached
  const wall = layer==='wall'
  const { canvas,ctx } = makeCanvas(matWidth, wall ? 768 : matHeight)
  ctx.fillStyle = layer === 'occlusion' ? '#fff' : '#000'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.translate(10*uvScale,wall ? 0 : 8.5*uvScale)
  ctx.scale(uvScale, wall ? 256/3.4 : uvScale)

  const pool = (x:number,z:number,w:number,h:number,color:string) => {
    ctx.save()
    ctx.translate(x,z)
    ctx.scale(w,h)
    const gradient = ctx.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0,color)
    gradient.addColorStop(1, color.slice(0,7)+'00')
    ctx.fillStyle = gradient
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  if (layer==='ceiling') {
    // 每圈暗槽向顶面溢出的光，越过吊顶外缘后迅速衰减。
    for (const id of roomIds) {
      if (id==='garden') continue
      const [a,b,c,d] = rooms[id].rect
      const inset = id==='living' ? 0.42 : 0.27
      ctx.save()
      ctx.beginPath()
      ctx.rect(a,c,b-a,d-c)
      ctx.clip()
      for (const [blur,alpha] of [[0.42,0.65],[0.16,0.84],[0.044,1]]) {
        ctx.shadowBlur=blur*uvScale
        ctx.shadowColor = id==='second' ? '#a7c3ff' : '#ffb66e'
        ctx.globalAlpha=alpha
        ctx.strokeStyle = id==='second' ? '#d2daff' : '#ffeed4'
        ctx.lineWidth=0.065
        ctx.strokeRect(a+inset,c+inset,b-a-2*inset,d-c-2*inset)
      }
      ctx.restore()
    }
    // 磁吸轨道边缘的少量反光，沿灯条变亮。
    ctx.globalCompositeOperation = 'lighter'
    for (const x of rails) {
      pool(x, -2.49, 0.33, 1.26, '#ffc27c22')
      pool(x, -0.74, 0.32, 0.73, '#ffc27c22')
      pool(x, 1.38, 0.32, 0.94, '#ffc27c22')
    }
  } else if (wall) {
    for (let row = 0; row < 3; row++) {
      ctx.save()
      ctx.translate(0, row * 3.4)
      ctx.beginPath()
      ctx.rect(-10, 0, 20, 3.4)
      ctx.clip()
      const wash = ctx.createLinearGradient(0, 0, 0, 3.4)
      wash.addColorStop(0,'#100c08')
      wash.addColorStop(0.13,'#261a11')
      wash.addColorStop(0.6,'#110d09')
      wash.addColorStop(1,'#050403')
      ctx.fillStyle = wash
      ctx.fillRect(-10, 0, 20, 3.4)
      ctx.globalCompositeOperation = 'lighter'
      if (row < 2) {
        // 距离天花越远，筒灯在墙上扫出的光斑越宽，照度越低。
        const lights = row === 0 ? galleryLights : cinemaLights
        for (const z of [-4.53, -2.97, ...lights, 2.46]) {
          pool(z, 1.58, 0.84, 1.36, '#eaa55b49')
          pool(z, 1.01, 0.53, 0.71, '#ffcb8075')
          pool(z, 0.72, 0.31, 0.36, '#ffdfa16b')
        }
      } else {
        for (let i = -5; i <= 5; i++) {
          pool(-1+i*2.52,1.02,0.83,1.17,'#c0854250')
          pool(-1+i*2.52,0.65,0.46,0.57,'#ffca8354')
        }
      }
      ctx.restore()
    }
  } else if (layer==='floor') {
    ctx.globalCompositeOperation='lighter'
    for (const x of rails) {
      pool(x, -2.49, 1.55, 2.95, '#ffca8754')
      pool(x, 0.68, 1.61, 2.74, '#ffc87758')
    }
    pool(-3.7, 0.02, 1.02, 2.32, '#f0bc7d7c')
    pool(0,-0.9,2.3,2.4,'#ffab609e')
    pool(-3, -4.78, 1.28, 1.6,'#ffc17970')
    pool(-0.48,-5.49,3.86,2.92,'#768aff69')
    for(const z of [-4.45,1.05]) pool(-8.95,z,2.9,2.15,'#7094ff80')
    for(const z of [-5.4,-1,2.27]) pool(8.95,z,2.8,1.98,'#7094ff76')
    pool(6.6,-1.82,2.12,1.28,'#ffb4536c')
    pool(0.15,3.16,1.72,1.71,'#ffbd807c')
  } else {
    const contacts: Rect[] = [
      [3.54,4,-1.31,1.69], [-8.64,-4.48,-1.34,-0.376], [-4.66,-4.12,-0.39,1.35],
      [-3.68,-2.12,-5.5,-4.72],[0.6,3.4,-5.47,-4.88], [-1.9,-0.9,3.02,3.5],
      [4.85,8.98,-3.1,-2.41],[8.31,8.98,-2.41,0.96], [5.78,7.52,-1.4,-0.42],
      [1.26,2.30,-1.24,0.86], [-3.98,-3.65,-4.6,-3.72], [5.03,6.53,1.26,1.9],
    ]
    for(const [x0,x1,z0,z1] of contacts) {
      ctx.shadowColor = '#180e09ae'
      ctx.shadowBlur = 0.32*uvScale
      ctx.fillStyle='#150e0863'
      ctx.fillRect(x0,z0,x1-x0,z1-z0)
      ctx.shadowBlur = 0
    }
    ctx.shadowColor='transparent'
    pool(0,-0.9,1.55,1.5,'#170c07ed')
    pool(-8,0.45,0.7,0.7,'#170c079b')
    pool(-5.1,0.45,0.7,0.7,'#170c079b')
    pool(-1.76,-5.12,0.49,0.48,'#170c07d9')
    pool(1.9,1.15,0.51,0.51,'#170c07ac')
    pool(1.76,-1.91,0.39,0.39,'#170c07c9')
    // 地板与踢脚线接缝，房门位置保留过道的亮度。
    for (const side of [-1, 1]) {
      const x = side * 4
      const edge = ctx.createLinearGradient(x, 0, x - side * 0.15, 0)
      edge.addColorStop(0, '#211b17a8')
      edge.addColorStop(0.32, '#211b1740')
      edge.addColorStop(1, '#211b1700')
      ctx.fillStyle = edge
      let z = -5.5
      for (const door of doorways.filter((d) => d.x === x)) {
        ctx.fillRect(x, z, -side * 0.15, door.from - z)
        z = door.to
      }
      ctx.fillRect(x, z, -side * 0.15, 3.5 - z)
    }
  }
  const map = new THREE.CanvasTexture(canvas)
  map.channel=1
  textures.set(layer,map)
  return map
}

export function attachIndirectLight(batches: Batch[], ceiling: THREE.Material, wall: THREE.Material, floors: THREE.Material[]) {
  const lit: THREE.MeshStandardMaterial[] = []
  for (const item of batches) {
    if (!(item.material instanceof THREE.MeshStandardMaterial)) continue
    if (item.material!==ceiling && item.material!==wall && !floors.includes(item.material)) continue
    const layer = item.material===ceiling ? 'ceiling' : item.material===wall ? 'wall' : 'floor'
    const material = item.material.clone()
    item.material = material
    project(item.geometry, layer==='wall')
    material.lightMap=lightMap(layer)
    if (layer==='floor') {
      material.aoMap=lightMap('occlusion')
      material.aoMapIntensity=0.83
    }
    lit.push(material)
  }
  return lit
}
