import * as THREE from 'three'
import type { Memory } from '../data/memories'
import { createCardTexture, createPhotoDataUrl, createPhotoTexture } from './graphics'

const textureCache = new Map<string, THREE.Texture>()
const dataUrlCache = new Map<string, string>()

/** 让贴图按目标宽高比「裁切铺满」，避免照片被拉伸变形 */
function coverFit(texture: THREE.Texture, image: { width: number; height: number }, frameAspect: number) {
  const aspect = image.width / image.height
  if (aspect > frameAspect) {
    const s = frameAspect / aspect
    texture.repeat.set(s, 1)
    texture.offset.set((1 - s) / 2, 0)
  } else {
    const s = aspect / frameAspect
    texture.repeat.set(1, s)
    texture.offset.set(0, (1 - s) / 2)
  }
  texture.needsUpdate = true
}

/** 相片贴图：真实照片走 TextureLoader 异步加载，占位插画直接程序化生成 */
export function getMemoryTexture(memory: Memory, frameAspect?: number): THREE.Texture {
  const key = `${memory.photo ?? `placeholder-${memory.placeholder}-${memory.title}`}@${frameAspect ?? 'free'}`
  const hit = textureCache.get(key)
  if (hit) return hit

  let texture: THREE.Texture
  if (memory.photo) {
    texture = new THREE.TextureLoader().load(memory.photo, (loaded) => {
      if (frameAspect) coverFit(loaded, loaded.image as HTMLImageElement, frameAspect)
    })
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
  } else if (memory.placeholder >= 6) {
    texture = createCardTexture(['留给下一个纪念日'], { width: 512, height: 384 })
  } else {
    texture = createPhotoTexture(memory.placeholder, `${memory.date} · ${memory.title}`)
  }
  textureCache.set(key, texture)
  return texture
}

/** 供 DOM 预览使用的图片地址（占位插画转成 data URL，不带相框标签） */
export function getMemoryImageSrc(memory: Memory): string {
  if (memory.photo) return memory.photo
  const key = `${memory.placeholder}-${memory.title}`
  const hit = dataUrlCache.get(key)
  if (hit) return hit
  const url = memory.placeholder >= 6 ? createCardDataUrl() : createPhotoDataUrl(memory.placeholder)
  dataUrlCache.set(key, url)
  return url
}

let futureDataUrl: string | null = null
function createCardDataUrl() {
  if (!futureDataUrl) {
    const texture = createCardTexture(['留给下一个纪念日'], { width: 512, height: 384 })
    futureDataUrl = (texture.image as HTMLCanvasElement).toDataURL('image/jpeg', 0.9)
  }
  return futureDataUrl
}

const uploadCache = new Map<string, THREE.Texture>()

export function releaseUploadedTexture(url: string) {
  for (const [key, texture] of uploadCache) {
    if (key.startsWith(url + '@')) {
      uploadCache.delete(key)
      texture.dispose()
    }
  }
}

/** 把用户本地上传的图片转成贴图（data URL / object URL 均可），按相框比例裁切铺满 */
export function getUploadedTexture(url: string, frameAspect = 1.375): THREE.Texture {
  const key = `${url}@${frameAspect}`
  const hit = uploadCache.get(key)
  if (hit) return hit
  const texture = new THREE.TextureLoader().load(url, (loaded) => {
    coverFit(loaded, loaded.image as HTMLImageElement, frameAspect)
  })
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  uploadCache.set(key, texture)
  return texture
}
