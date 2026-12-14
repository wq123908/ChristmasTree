import { useEffect } from 'react'
import { create } from 'zustand'
import { useAmbienceStore } from '../store/useAmbienceStore'
import { releaseUploadedTexture } from '../textures/memoryTextures'

const STORE = 'photos'
const KEY = 'future'
type FrameStatus = {
  busy: boolean
  saved: boolean
  message: string
}

export const useFrameStatus = create<FrameStatus>(() => ({ busy: false, saved: false, message: '' }))

/** 只存一张相框用的图片。等待整个事务提交后再提示成功，避免配额不足时误报。 */
function frameStorage(action: 'load' | 'delete' | Blob) {
  return new Promise<Blob | undefined>((resolve, reject) => {
    const request = indexedDB.open('anniversary.frame', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onerror = () => reject(request.error)
    request.onblocked = () => {
      request.onsuccess = () => request.result.close()
      reject(new Error('storage blocked'))
    }
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction(STORE, action === 'load' ? 'readonly' : 'readwrite')
        const photos = tx.objectStore(STORE)
        const read = action === 'load' ? photos.get(KEY) : undefined
        if (action === 'delete') photos.delete(KEY)
        else if (action !== 'load') photos.put(action, KEY)
        tx.onabort = () => reject(tx.error)
        tx.oncomplete = () => resolve(read?.result)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

async function decodePhoto(blob: Blob) {
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('empty image')
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** 只保留相框所需的分辨率，不保存原文件名及拍摄元数据。 */
async function makePrint(file: File) {
  const image = await decodePhoto(file)
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fbf8f1'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('encode failed')), 'image/jpeg', 0.92),
  )
}

function showPhoto(blob: Blob | null) {
  const { futurePhoto, setFuturePhoto } = useAmbienceStore.getState()
  setFuturePhoto(blob ? URL.createObjectURL(blob) : null)
  if (futurePhoto) {
    releaseUploadedTexture(futurePhoto)
    URL.revokeObjectURL(futurePhoto)
  }
}

export function useRestoreFramePhoto() {
  useEffect(() => {
    // StrictMode 会重复执行挂载效果，正在读取或已挂上照片时无需再读。
    if (useFrameStatus.getState().busy || useAmbienceStore.getState().futurePhoto) return
    useFrameStatus.setState({ busy: true })
    void frameStorage('load').then(async (photo) => {
      if (!photo) return
      useFrameStatus.setState({ saved: true })
      await decodePhoto(photo)
      showPhoto(photo)
    }).catch(() => {
      useFrameStatus.setState({ message: useFrameStatus.getState().saved
        ? '这张照片暂时无法显示，可以更换或删除。'
        : '无法读取本地相框，仍可在本次打开时挂照片。' })
    }).finally(() => useFrameStatus.setState({ busy: false }))
  }, [])
}

export async function changeFramePhoto(file: File | null) {
  const { busy, saved } = useFrameStatus.getState()
  if (busy) return
  useFrameStatus.setState({ busy: true, message: '' })
  try {
    if (!file) {
      if (saved) await frameStorage('delete')
      showPhoto(null)
      useFrameStatus.setState({ saved: false, message: '已从相框中删除。' })
      return
    }
    const photo = await makePrint(file)
    try {
      await frameStorage(photo)
      useFrameStatus.setState({ saved: true, message: '照片已挂好。' })
    } catch {
      if (saved) {
        useFrameStatus.setState({ message: '没能保存新照片，原照片仍在。请检查浏览器的可用空间。' })
        return
      }
      useFrameStatus.setState({ message: '浏览器暂时无法保存，照片仅本次打开可见。' })
    }
    showPhoto(photo)
  } catch {
    useFrameStatus.setState({ message: file ? '这张照片打不开，请换一张 JPG 或 PNG 试试。' : '照片未能删除，请重试。' })
  } finally {
    useFrameStatus.setState({ busy: false })
  }
}
