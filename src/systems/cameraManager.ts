type CameraListener = (stream: MediaStream | null) => void

function friendlyError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return '还没有获得摄像头授权，可以在浏览器地址栏左侧允许后再试'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return '没有找到可用的摄像头'
  if (name === 'NotReadableError') return '摄像头似乎正被其它应用占用'
  return '摄像头暂时无法开启'
}

/**
 * 统一摄像头流管理：同框镜头与手势魔法共享同一个 MediaStream。
 * 引用计数归零时停止所有 track，避免重复请求与内存泄漏。
 */
class CameraManager {
  private stream: MediaStream | null = null
  private pending: Promise<MediaStream> | null = null
  private consumers = 0
  private listeners = new Set<CameraListener>()

  subscribe(listener: CameraListener) {
    this.listeners.add(listener)
    listener(this.stream)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getStream() {
    return this.stream
  }

  private emit() {
    this.listeners.forEach((listener) => listener(this.stream))
  }

  private async ensureStream(): Promise<MediaStream> {
    if (this.stream) return this.stream
    if (this.pending) return this.pending
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('当前环境无法访问摄像头（需要 HTTPS 或 localhost）')
    }
    this.pending = navigator.mediaDevices
      .getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      })
      .then((stream) => {
        this.stream = stream
        this.emit()
        return stream
      })
      .finally(() => {
        this.pending = null
      })
    return this.pending
  }

  /** 申请摄像头（可多次调用，共享同一个流） */
  async acquire(): Promise<MediaStream> {
    this.consumers++
    try {
      return await this.ensureStream()
    } catch (error) {
      this.consumers--
      throw new Error(friendlyError(error))
    }
  }

  /** 释放一次引用；没有任何使用者时停止所有 track */
  release() {
    this.consumers = Math.max(0, this.consumers - 1)
    if (this.consumers > 0 || !this.stream) return
    this.stream.getTracks().forEach((track) => track.stop())
    this.stream = null
    this.emit()
  }
}

export const cameraManager = new CameraManager()
