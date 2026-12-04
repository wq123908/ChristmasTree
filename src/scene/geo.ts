import * as THREE from 'three'

/**
 * 生成按世界坐标铺贴 UV 的盒子，保证墙体的每一段（窗上、窗下、门楣）
 * 纹理密度一致、接缝连续。tile 为贴图一次重复对应的米数。
 */
export function worldUVBox(
  size: [number, number, number],
  position: [number, number, number],
  tile: number,
) {
  const geo = new THREE.BoxGeometry(size[0], size[1], size[2])
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + position[0]
    const y = pos.getY(i) + position[1]
    const z = pos.getZ(i) + position[2]
    const nx = Math.abs(nor.getX(i))
    const ny = Math.abs(nor.getY(i))
    if (nx > 0.5) uv.setXY(i, z / tile, y / tile)
    else if (ny > 0.5) uv.setXY(i, x / tile, z / tile)
    else uv.setXY(i, x / tile, y / tile)
  }
  uv.needsUpdate = true
  return geo
}

/** 水平地面（法线朝上），UV 按世界坐标铺贴，供反射地板等材质使用 */
export function worldUVPlane(width: number, depth: number, tile: number) {
  const geo = new THREE.PlaneGeometry(width, depth)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / tile, pos.getZ(i) / tile)
  }
  uv.needsUpdate = true
  return geo
}
