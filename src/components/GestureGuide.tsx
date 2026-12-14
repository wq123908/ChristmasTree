import { useEffect, useRef, useState } from 'react'
import { Check, Heart } from 'lucide-react'
import { gestureEngine } from '../systems/gestureEngine'
import { useGestureStore } from '../store/useGestureStore'
import { useSceneStore } from '../store/useSceneStore'
import { PalmIcon, PinchIcon } from './icons/HandIcons'

const STEPS = [
  { id: 'palm', title: '张开手掌轻移', sub: '感受房间视角跟随', Icon: PalmIcon },
  { id: 'pinch', title: '伸出食指瞄准物件', sub: '停稳 0.7 秒，或轻捏两指确认', Icon: PinchIcon },
  { id: 'heart', title: '双手比心，保持 0.6 秒', sub: '两食指在上、两拇指在下相接，唤醒星河', Icon: Heart },
] as const

/** 三步实时检测动作，可随时跳过。 */
export function GestureGuide() {
  const guideOpen = useGestureStore((s) => s.guideOpen)
  const [done, setDone] = useState([false, false, false])
  const [active, setActive] = useState(0)
  const palmStart = useRef<number | null>(null)
  const pointStart = useRef<number | null>(null)

  useEffect(() => {
    if (!guideOpen) return
    setDone([false, false, false])
    setActive(0)
    palmStart.current = pointStart.current = null
  }, [guideOpen])

  useEffect(() => {
    if (!guideOpen) return
    return gestureEngine.subscribe((frame) => {
      const isGalaxy = useSceneStore.getState().isGalaxyMode
      setDone((prev) => {
        if (prev[0] && prev[1] && prev[2]) return prev
        const next = [...prev]
        if (!next[0]) {
          if (frame.mode === 'palm') {
            if (palmStart.current === null) palmStart.current = performance.now()
            else if (performance.now() - palmStart.current > 600) next[0] = true
          } else {
            palmStart.current = null
          }
        }
        if (frame.mode === 'point') pointStart.current ??= performance.now()
        else pointStart.current = null
        if (frame.pinch || (pointStart.current !== null && performance.now() - pointStart.current >= 700)) next[1] = true
        if (frame.heart >= 1 || frame.spread >= 1 || isGalaxy) next[2] = true
        return next.some((value, i) => value !== prev[i]) ? next : prev
      })
    })
  }, [guideOpen])

  useEffect(() => {
    if (!guideOpen) return
    const index = done.findIndex((d) => !d)
    if (index === -1) {
      const timer = window.setTimeout(() => {
        useGestureStore.getState().setGuideOpen(false)
        useGestureStore.getState().setGuideDone(true)
      }, 900)
      return () => window.clearTimeout(timer)
    }
    if (index !== active) {
      const timer = window.setTimeout(() => setActive(index), 700)
      return () => window.clearTimeout(timer)
    }
  }, [done, active, guideOpen])

  if (!guideOpen) return null

  const skip = () => {
    useGestureStore.getState().setGuideOpen(false)
    useGestureStore.getState().setGuideDone(true)
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-24 z-40 flex justify-center px-4">
      <div className="pointer-events-auto w-[min(90vw,400px)] rounded-2xl px-5 py-4 glass-luxe animate-rise-in">
        <div className="mb-3 flex items-center gap-3 text-[10px] tracking-[0.4em] text-[#E8D5B7]/60">
          <span>✦</span>
          <span>星尘手势引导</span>
          <span className="h-px flex-1 bg-white/10" />
          <button type="button" onClick={skip} className="tracking-[0.3em] text-white/45 transition hover:text-[#E8D5B7] cursor-pointer">
            跳过
          </button>
        </div>
        <ul className="space-y-2">
          {STEPS.map((step, i) => {
            const Icon = step.Icon
            const isDone = done[i]
            const isActive = active === i && !isDone
            return (
              <li
                key={step.id}
                className={`flex items-center gap-3.5 rounded-xl px-3 py-2 transition-all duration-500 ${
                  isActive ? 'bg-white/6' : ''
                } ${isDone ? 'opacity-60' : isActive ? 'opacity-100' : 'opacity-45'}`}
              >
                <span className="w-5 text-[10px] tracking-[0.2em] text-[#E8D5B7]/70">0{i + 1}</span>
                <Icon className={`h-6 w-6 ${isDone || isActive ? 'text-[#E8D5B7]' : 'text-white/50'}`} />
                <span className="flex-1">
                  <span className="block text-xs tracking-[0.18em] text-[#f4efe6]">{step.title}</span>
                  <span className="block text-[10px] tracking-[0.12em] text-white/45">{step.sub}</span>
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border-[0.5px] transition-all duration-500 ${
                    isDone ? 'border-[#E8D5B7] bg-[#E8D5B7]/20 text-[#E8D5B7] shadow-[0_0_12px_rgba(232,213,183,0.5)]' : 'border-white/25'
                  }`}
                >
                  {isDone && <Check className="h-3 w-3" strokeWidth={1.25} />}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
