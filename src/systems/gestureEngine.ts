import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { describeHand, PINCH_EXIT, type GestureMode, type Point } from './gestureClassifier'

export type GestureFrame = {
  /** 检测到的手的数量 */
  hands: number
  /** 主手当前手势 */
  mode: GestureMode
  /** 星尘虚拟光标（屏幕归一化坐标，0~1；已做镜像） */
  cursor: { x: number; y: number; visible: boolean }
  /** 平滑后的手部关键点（已镜像），用于骨骼叠层 */
  landmarks: Point[][]
  /** 双手展开充能 0~1 */
  spread: number
  /** 握拳充能 0~1 */
  fist: number
  /** 捏合触发（边沿） */
  pinch: boolean
  /** 左右挥手（边沿）：-1 上一张 / 1 下一张 */
  swipe: -1 | 0 | 1
  /** 比耶或双手比心（边沿） */
  victory: boolean
  /** 手掌前推（边沿，> 0 表示推向镜头） */
  push: number
  /** 主手手掌尺寸（用于前进/后退） */
  size: number
  /** 主手手掌中心（已镜像） */
  palm: Point | null
  /** 环境光线偏暗 */
  dim: boolean
}

const EMPTY: GestureFrame = {
  hands: 0,
  mode: 'none',
  cursor: { x: 0.5, y: 0.5, visible: false },
  landmarks: [],
  spread: 0,
  fist: 0,
  pinch: false,
  swipe: 0,
  victory: false,
  push: 0,
  size: 0,
  palm: null,
  dim: false,
}

const HOLD_MS = 600
const SMOOTH = 0.42
const DETECT_INTERVAL = 30

/** MediaPipe HandLandmarker 封装：EMA 平滑、状态防抖、长按充能与挥手/前推检测 */
class GestureEngine {
  private landmarker: HandLandmarker | null = null
  private video: HTMLVideoElement | null = null
  private raf = 0
  private running = false
  private lastDetect = 0
  private listeners = new Set<(frame: GestureFrame) => void>()
  private smoothed: Point[][] = []
  private cursor = { x: 0.5, y: 0.5 }
  private pinching = false
  private wasPinching = false
  private lastPinch = 0
  private lastVictory = 0
  private lastSwipe = 0
  private spreadStart: number | null = null
  private fistStart: number | null = null
  private history: { t: number; x: number; size: number }[] = []
  private dim = false
  private dimTimer = 0
  private probe = document.createElement('canvas')
  private initPromise: Promise<void> | null = null

  subscribe(listener: (frame: GestureFrame) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** 加载 WASM 与手部模型（全部来自本地 public/mediapipe 与 public/models，不依赖外链） */
  init(): Promise<void> {
    if (this.initPromise) return this.initPromise
    this.initPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm')
      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        })
      } catch {
        // 部分设备不支持 GPU delegate，退回 CPU
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
        })
      }
    })()
    return this.initPromise
  }

  attach(video: HTMLVideoElement) {
    this.video = video
  }

  start() {
    if (this.running) return
    this.running = true
    this.raf = requestAnimationFrame(this.loop)
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.smoothed = []
    this.history = []
    this.pinching = false
    this.wasPinching = false
    this.spreadStart = null
    this.fistStart = null
    this.listeners.forEach((listener) => listener(EMPTY))
  }

  /** 调试用：注入合成的手部关键点，走与真实识别完全相同的处理链路 */
  simulate(landmarks: Point[][]) {
    if (!this.running) return
    this.emit(this.process(landmarks, performance.now()))
  }

  private loop = () => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now()
    if (now - this.lastDetect < DETECT_INTERVAL) return
    this.lastDetect = now
    const video = this.video
    if (!video || !this.landmarker || video.readyState < 2) return
    let raw: Point[][] = []
    try {
      const result = this.landmarker.detectForVideo(video, now)
      raw = (result.landmarks ?? []) as Point[][]
    } catch {
      return
    }
    this.emit(this.process(raw, now))
    if (now - this.dimTimer > 1200) {
      this.dimTimer = now
      this.dim = this.measureBrightness(video)
    }
  }

  private emit(frame: GestureFrame) {
    this.listeners.forEach((listener) => listener(frame))
  }

  private measureBrightness(video: HTMLVideoElement) {
    try {
      this.probe.width = 16
      this.probe.height = 12
      const ctx = this.probe.getContext('2d', { willReadFrequently: true })
      if (!ctx) return false
      ctx.drawImage(video, 0, 0, 16, 12)
      const data = ctx.getImageData(0, 0, 16, 12).data
      let sum = 0
      for (let i = 0; i < data.length; i += 4) sum += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
      return sum / (data.length / 4) < 46
    } catch {
      return false
    }
  }

  private process(raw: Point[][], now: number): GestureFrame {
    // EMA 平滑：消除光标与骨骼抖动
    this.smoothed = raw.map((hand, i) => {
      const previous = this.smoothed[i]
      if (!previous || previous.length !== hand.length) return hand.map((p) => ({ ...p }))
      return hand.map((p, k) => ({
        x: previous[k].x + (p.x - previous[k].x) * SMOOTH,
        y: previous[k].y + (p.y - previous[k].y) * SMOOTH,
        z: p.z,
      }))
    })
    const shapes = this.smoothed.map(describeHand)
    const primary = shapes[0]
    if (!primary) {
      this.pinching = false
      this.wasPinching = false
      this.spreadStart = null
      this.fistStart = null
      this.history = []
      return { ...EMPTY, dim: this.dim }
    }

    // 捏合防抖（进入/退出阈值不同）
    // 捏合防抖：进入需要明确的捏合形状；退出手指张开，或手已握成拳（握拳时两指尖同样很近）
    if (!this.pinching && primary.mode === 'pinch') this.pinching = true
    else if (this.pinching && (primary.mode === 'fist' || primary.pinchDistance > PINCH_EXIT)) this.pinching = false
    const mode: GestureMode = this.pinching ? 'pinch' : primary.mode
    const two = shapes.length >= 2
    const gap = two ? Math.abs(shapes[0].center.x - shapes[1].center.x) : 0

    // 双手向外展开：保持 0.6 秒
    let spread = 0
    if (two && shapes[0].mode === 'palm' && shapes[1].mode === 'palm' && gap > 0.36) {
      if (this.spreadStart === null) this.spreadStart = now
      spread = Math.min(1, (now - this.spreadStart) / HOLD_MS)
    } else {
      this.spreadStart = null
    }

    // 握拳保持：0.6 秒
    let fist = 0
    if (mode === 'fist' && !two) {
      if (this.fistStart === null) this.fistStart = now
      fist = Math.min(1, (now - this.fistStart) / HOLD_MS)
    } else {
      this.fistStart = null
    }

    const pinch = mode === 'pinch' && !this.wasPinching && now - this.lastPinch > 350
    if (pinch) this.lastPinch = now
    this.wasPinching = mode === 'pinch'

    // 比耶或双手比心
    const heart =
      two && gap < 0.24 && (shapes[0].mode === 'pinch' || shapes[0].mode === 'fist') && (shapes[1].mode === 'pinch' || shapes[1].mode === 'fist')
    const victory = (mode === 'victory' || heart) && now - this.lastVictory > 2500
    if (victory) this.lastVictory = now

    // 挥手与前推：比较 250ms 前的位置/尺寸
    const mirroredX = 1 - primary.center.x
    this.history.push({ t: now, x: mirroredX, size: primary.size })
    while (this.history.length && now - this.history[0].t > 320) this.history.shift()
    const past = this.history[0]
    let swipe: -1 | 0 | 1 = 0
    let push = 0
    if (past && now - this.lastSwipe > 700 && (mode === 'palm' || mode === 'point')) {
      const dx = mirroredX - past.x
      if (Math.abs(dx) > 0.2) {
        swipe = dx > 0 ? 1 : -1
        this.lastSwipe = now
      }
      const ds = primary.size - past.size
      if (ds > 0.045) {
        push = ds
        this.lastSwipe = now
      }
    }

    // 星尘虚拟光标：指向时跟随食指，捏合时落在两指之间
    const source = mode === 'pinch' ? { x: (primary.indexTip.x + primary.thumbTip.x) / 2, y: (primary.indexTip.y + primary.thumbTip.y) / 2 } : primary.indexTip
    const targetX = 1 - source.x
    this.cursor.x += (targetX - this.cursor.x) * 0.55
    this.cursor.y += (source.y - this.cursor.y) * 0.55

    return {
      hands: shapes.length,
      mode,
      cursor: { x: this.cursor.x, y: this.cursor.y, visible: mode === 'point' || mode === 'pinch' },
      landmarks: this.smoothed.map((hand) => hand.map((p) => ({ x: 1 - p.x, y: p.y }))),
      spread,
      fist,
      pinch,
      swipe,
      victory,
      push,
      size: primary.size,
      palm: { x: mirroredX, y: primary.center.y },
      dim: this.dim,
    }
  }
}

export const gestureEngine = new GestureEngine()

// 开发模式下暴露实例，便于在控制台或自动化测试里注入合成关键点
if (import.meta.env.DEV) {
  ;(window as unknown as { __gestureEngine?: GestureEngine }).__gestureEngine = gestureEngine
}
