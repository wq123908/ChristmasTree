import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Frame, Hand, Maximize2, Minimize2 } from 'lucide-react'
import { cameraManager } from '../systems/cameraManager'
import { gestureEngine } from '../systems/gestureEngine'
import { useGestureStore } from '../store/useGestureStore'

type FrameStyle = 'cinema' | 'polaroid'
type Size = 'small' | 'medium' | 'collapsed'

const WIDTH: Record<Exclude<Size, 'collapsed'>, number> = { small: 176, medium: 256 }
const ASPECT = 0.75
const POLAROID_FOOT = 38
const STORAGE_KEY = 'anniversary.reaction-cam'

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
]

type Prefs = { x?: number; y?: number; size?: Size; style?: FrameStyle; skeleton?: boolean }

function loadPrefs(): Prefs {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Prefs
  } catch {
    return {}
  }
}

const today = () => {
  const now = new Date()
  return `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
}

/** 纪念同框镜头：清晰镜像的真人画中画，可拖拽、三档尺寸、两种画框与骨骼叠层 */
export function ReactionCam() {
  const cameraOn = useGestureStore((s) => s.cameraOn)
  const gestureOn = useGestureStore((s) => s.gestureOn)
  const status = useGestureStore((s) => s.status)
  const handDetected = useGestureStore((s) => s.handDetected)
  const dim = useGestureStore((s) => s.dim)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null)

  const prefs = useRef(loadPrefs())
  const [size, setSize] = useState<Size>(prefs.current.size ?? 'medium')
  const [style, setStyle] = useState<FrameStyle>(prefs.current.style ?? 'cinema')
  const [skeleton, setSkeleton] = useState(prefs.current.skeleton ?? false)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(prefs.current.x !== undefined ? { x: prefs.current.x, y: prefs.current.y ?? 0 } : null)
  const [hover, setHover] = useState(false)

  const width = size === 'collapsed' ? 56 : WIDTH[size]
  const height = size === 'collapsed' ? 56 : width * ASPECT + (style === 'polaroid' ? POLAROID_FOOT : 0)

  const clampPos = useCallback(
    (x: number, y: number) => ({
      x: Math.min(Math.max(8, x), window.innerWidth - width - 8),
      y: Math.min(Math.max(8, y), window.innerHeight - height - 8),
    }),
    [width, height],
  )

  const resolved = pos ?? clampPos(window.innerWidth - width - 24, window.innerHeight - height - 104)

  const save = useCallback(
    (next: Partial<Prefs>) => {
      prefs.current = { ...prefs.current, ...next }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs.current))
      } catch {
        // 隐私模式下可能无法写入，忽略即可
      }
    },
    [],
  )

  // 摄像头流（与手势魔法共享同一个 MediaStream）
  useEffect(() => {
    if (!cameraOn) return
    let active = true
    const video = videoRef.current
    const unsubscribe = cameraManager.subscribe((stream) => {
      if (video && video.srcObject !== stream) video.srcObject = stream
    })
    cameraManager
      .acquire()
      .then((stream) => {
        if (!active || !videoRef.current) return
        videoRef.current.srcObject = stream
        void videoRef.current.play().catch(() => undefined)
      })
      .catch((error: Error) => {
        if (!active) return
        useGestureStore.getState().setStatus('error', error.message)
        useGestureStore.getState().setCameraOn(false)
      })
    return () => {
      active = false
      unsubscribe()
      cameraManager.release()
      if (video) {
        video.pause()
        video.srcObject = null
      }
    }
  }, [cameraOn])

  // 极细香槟金手部骨骼叠层
  useEffect(() => {
    if (!cameraOn || !skeleton || !gestureOn) return
    return gestureEngine.subscribe((frame) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(232, 213, 183, 0.6)'
      ctx.fillStyle = 'rgba(255, 248, 236, 0.85)'
      ctx.lineWidth = Math.max(1, w / 220)
      for (const hand of frame.landmarks) {
        ctx.beginPath()
        for (const [a, b] of HAND_CONNECTIONS) {
          ctx.moveTo(hand[a].x * w, hand[a].y * h)
          ctx.lineTo(hand[b].x * w, hand[b].y * h)
        }
        ctx.stroke()
        for (const point of hand) {
          ctx.beginPath()
          ctx.arc(point.x * w, point.y * h, Math.max(1.2, w / 160), 0, Math.PI * 2)
          ctx.fill()
        }
      }
    })
  }, [cameraOn, skeleton, gestureOn])

  useEffect(() => {
    const onResize = () => setPos((current) => (current ? clampPos(current.x, current.y) : current))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [clampPos])

  if (!cameraOn) return null

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (size === 'collapsed') return
    // 控制条上的按钮不触发拖拽（否则指针捕获会让点击落到画框上）
    if ((event.target as HTMLElement).closest('button')) return
    drag.current = { sx: event.clientX, sy: event.clientY, ox: resolved.x, oy: resolved.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    setPos(clampPos(drag.current.ox + event.clientX - drag.current.sx, drag.current.oy + event.clientY - drag.current.sy))
  }
  const onPointerUp = () => {
    if (!drag.current) return
    drag.current = null
    save({ x: resolved.x, y: resolved.y })
  }

  const cycleSize = () => {
    const next: Size = size === 'medium' ? 'small' : 'medium'
    setSize(next)
    save({ size: next })
  }
  const toggleStyle = () => {
    const next: FrameStyle = style === 'cinema' ? 'polaroid' : 'cinema'
    setStyle(next)
    save({ style: next })
  }
  const toggleSkeleton = () => {
    setSkeleton((s) => {
      save({ skeleton: !s })
      return !s
    })
  }
  const collapse = () => {
    setSize('collapsed')
    save({ size: 'collapsed' })
  }
  const expand = () => {
    setSize('medium')
    save({ size: 'medium' })
  }

  const hint =
    gestureOn && status === 'ready'
      ? dim
        ? '光线稍暗，靠近屏幕灯光手势会更灵敏'
        : !handDetected
          ? '把手举到镜头前试试'
          : null
      : null

  const collapsed = size === 'collapsed'
  const videoBox = (
    <div className={`relative overflow-hidden bg-black/60 ${collapsed ? 'h-full w-full' : ''}`} style={collapsed ? undefined : { height: width * ASPECT }}>
      <video ref={videoRef} muted playsInline autoPlay className="h-full w-full -scale-x-100 object-cover" />
      {skeleton && gestureOn && <canvas ref={canvasRef} width={512} height={384} className="pointer-events-none absolute inset-0 h-full w-full" />}
      {!collapsed && style === 'cinema' && (
        <div className="pointer-events-none absolute right-2.5 top-2.5 flex items-center gap-1.5 text-[9px] tracking-[0.3em] text-[#FFF8EC]/85">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E8D5B7] shadow-[0_0_8px_rgba(232,213,183,0.9)]" />
          REC · LIVE
        </div>
      )}
      {!collapsed && hint && (
        <div className="pointer-events-none absolute inset-x-0 bottom-2 px-3 text-center text-[10px] leading-4 tracking-[0.12em] text-[#FFF8EC]/75 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
          {hint}
        </div>
      )}
    </div>
  )

  if (collapsed) {
    return (
      <div
        style={{ left: resolved.x, top: resolved.y }}
        onClick={expand}
        className="fixed z-40 h-14 w-14 cursor-pointer overflow-hidden rounded-full border-[0.5px] border-[#E8D5B7]/50 bg-black/40 shadow-[0_0_30px_rgba(232,213,183,0.18)] backdrop-blur-md transition hover:border-[#E8D5B7]"
        aria-label="展开同框镜头"
      >
        {videoBox}
        <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/10" />
      </div>
    )
  }

  return (
    <div
      style={{ left: resolved.x, top: resolved.y, width }}
      className="group fixed z-40 select-none"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {/* 悬停才浮现的极细控制条 */}
      <div
        className={`absolute -top-9 right-0 flex items-center gap-1 rounded-full px-2 py-1 glass-luxe-soft transition-opacity duration-300 ${
          hover ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <button type="button" onClick={cycleSize} aria-label="切换尺寸" className="rounded-full p-1 text-white/60 transition hover:text-[#E8D5B7] cursor-pointer">
          {size === 'medium' ? <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.25} /> : <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.25} />}
        </button>
        <button
          type="button"
          onClick={toggleStyle}
          aria-label="切换画框"
          className={`rounded-full p-1 transition cursor-pointer ${style === 'polaroid' ? 'text-[#E8D5B7]' : 'text-white/60 hover:text-[#E8D5B7]'}`}
        >
          <Frame className="h-3.5 w-3.5" strokeWidth={1.25} />
        </button>
        <button
          type="button"
          onClick={toggleSkeleton}
          aria-label="手部骨骼叠层"
          className={`rounded-full p-1 transition cursor-pointer ${skeleton ? 'text-[#E8D5B7]' : 'text-white/60 hover:text-[#E8D5B7]'}`}
        >
          <Hand className="h-3.5 w-3.5" strokeWidth={1.25} />
        </button>
        <button type="button" onClick={collapse} aria-label="收起为小圆徽标" className="rounded-full p-1 text-white/60 transition hover:text-[#E8D5B7] cursor-pointer">
          <Camera className="h-3.5 w-3.5" strokeWidth={1.25} />
        </button>
      </div>

      {style === 'polaroid' ? (
        <div className="rounded-[3px] bg-[#f7f1e4] p-2 pb-0 shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
          {videoBox}
          <div className="flex h-[30px] items-center justify-between px-1 text-[#3f342b]">
            <span className="handwriting text-[12px] tracking-[0.08em]">Anniversary · Live</span>
            <span className="text-[9px] tracking-[0.2em] opacity-60">{today()}</span>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border-[0.5px] border-[#E8D5B7]/45 shadow-[0_0_40px_rgba(232,213,183,0.12),0_18px_50px_rgba(0,0,0,0.55)]">
          {videoBox}
        </div>
      )}
    </div>
  )
}
