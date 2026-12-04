import { useEffect, useRef } from 'react'
import { gestureEngine } from '../systems/gestureEngine'
import { useGestureStore } from '../store/useGestureStore'

const RADIUS = 26
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** 星尘虚拟光标：跟随指尖的香槟金光点；长按手势时外圈绘制环形充能进度 */
export function GestureCursor() {
  const gestureOn = useGestureStore((s) => s.gestureOn)
  const status = useGestureStore((s) => s.status)
  const root = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<SVGCircleElement>(null)

  useEffect(() => {
    if (!gestureOn) return
    return gestureEngine.subscribe((frame) => {
      const el = root.current
      if (!el) return
      el.style.opacity = frame.cursor.visible ? '1' : '0'
      el.style.transform = `translate3d(${frame.cursor.x * window.innerWidth}px, ${frame.cursor.y * window.innerHeight}px, 0)`
      const charge = Math.max(frame.spread, frame.fist)
      if (ring.current) {
        ring.current.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - charge))
        ring.current.style.opacity = charge > 0.02 ? '1' : '0'
      }
      if (dot.current) dot.current.style.transform = `translate(-50%, -50%) scale(${frame.mode === 'pinch' ? 0.62 : 1})`
    })
  }, [gestureOn])

  if (!gestureOn || status !== 'ready') return null

  return (
    <div ref={root} className="pointer-events-none fixed left-0 top-0 z-50 transition-opacity duration-300" style={{ opacity: 0 }}>
      {/* 环形充能圈 */}
      <svg className="absolute -translate-x-1/2 -translate-y-1/2" width="68" height="68" viewBox="0 0 68 68">
        <circle cx="34" cy="34" r={RADIUS} fill="none" stroke="rgba(232, 213, 183, 0.16)" strokeWidth="0.75" />
        <circle
          ref={ring}
          cx="34"
          cy="34"
          r={RADIUS}
          fill="none"
          stroke="#E8D5B7"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE}
          transform="rotate(-90 34 34)"
          style={{ opacity: 0, filter: 'drop-shadow(0 0 6px rgba(232, 213, 183, 0.8))' }}
        />
      </svg>
      {/* 星尘光点 + 十字微闪 */}
      <div ref={dot} className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-150">
        <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-[#E8D5B7]/25 blur-[6px]" />
        <span className="absolute -left-[0.5px] -top-3 h-6 w-px bg-gradient-to-b from-transparent via-[#FFF8EC] to-transparent" />
        <span className="absolute -left-3 -top-[0.5px] h-px w-6 bg-gradient-to-r from-transparent via-[#FFF8EC] to-transparent" />
        <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-[#FFF8EC] shadow-[0_0_12px_rgba(232, 213, 183, 0.95)]" />
      </div>
    </div>
  )
}
