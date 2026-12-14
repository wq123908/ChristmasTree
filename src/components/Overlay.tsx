import { useEffect, useState } from 'react'
import { coupleConfig, dayCounterText, daysTogether } from '../data/coupleConfig'
import { useGestureStore } from '../store/useGestureStore'
import { useSceneStore } from '../store/useSceneStore'

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 开场标题、实时恋爱计时器与「推开这扇门」按钮；推门后顶部淡出计时 */
export function Overlay() {
  const phase = useSceneStore((s) => s.phase)
  const openDoor = useSceneStore((s) => s.openDoor)
  const now = useNow()
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  const counter = dayCounterText(now)
  const days = daysTogether(now)

  return (
    <>
      {/* 门廊开场 */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-between px-6 py-10 transition-opacity duration-1000 ${
          phase === 'porch' ? 'opacity-100' : 'opacity-0 [&_button]:pointer-events-none'
        }`}
      >
        <p className="mt-4 text-[11px] uppercase tracking-[0.55em] text-[#E8D5B7]/60">{coupleConfig.subtitle}</p>

        <div className="flex flex-col items-center gap-6 text-center">
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[46vh] w-[80vw] max-w-3xl -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: 'radial-gradient(ellipse at center, rgba(4, 5, 12, 0.7) 0%, rgba(4, 5, 12, 0.36) 45%, rgba(4, 5, 12, 0) 72%)' }}
          />
          <h1
            className="text-5xl font-light tracking-[0.22em] sm:text-6xl"
            style={{
              backgroundImage: 'linear-gradient(180deg, #fffaf0 0%, #E8D5B7 55%, #b99c6b 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              filter: 'drop-shadow(0 4px 26px rgba(232, 213, 183, 0.35))',
            }}
          >
            {coupleConfig.title}
          </h1>
          <div className="flex flex-col items-center gap-1.5">
            <p className="text-lg tracking-[0.28em] text-[#f4efe6]/85 sm:text-xl">{counter}</p>
            <p className="font-mono text-[11px] tracking-[0.4em] text-[#E8D5B7]/45">
              {now.getFullYear()} · {clock}
            </p>
          </div>
        </div>

        <div className="mb-6 flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={openDoor}
            disabled={phase !== 'porch'}
            className="group pointer-events-auto relative px-10 py-3.5 text-sm tracking-[0.45em] text-[#E8D5B7] transition-all duration-500 hover:tracking-[0.55em] animate-float-slow cursor-pointer"
          >
            <span className="pointer-events-none absolute inset-0 rounded-full border-[0.5px] border-[#E8D5B7]/35 bg-black/25 backdrop-blur-md transition-all duration-500 group-hover:border-[#E8D5B7]/70 group-hover:bg-[#E8D5B7]/10" />
            <span className="relative z-10">{coupleConfig.enterButton}</span>
            <span className="pointer-events-none absolute inset-x-8 -bottom-2 h-px gold-line opacity-50 transition-opacity duration-500 group-hover:opacity-100" />
          </button>
          <p className="text-[11px] tracking-[0.3em] text-white/35">也可以直接点击门把手</p>
        </div>
      </div>

      {/* 推门后：顶部轻柔淡出的纪念日计时 */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-8 z-10 flex flex-col items-center gap-1.5 transition-all duration-1000 ${
          phase === 'opening' || phase === 'intro' ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
        }`}
      >
        <p className="text-sm tracking-[0.35em] text-[#f4efe6]/80 drop-shadow-[0_2px_14px_rgba(0,0,0,0.8)] sm:text-base">{counter}</p>
        <p className="text-[10px] tracking-[0.45em] text-[#E8D5B7]/50">
          第 {days} 天 · {coupleConfig.welcomeLine}
        </p>
      </div>

      <ExploreHint />
    </>
  )
}

/** 右上角极细微字提示：开始移动 4 秒后淡出，鼠标移到右上角或按 ? 时轻柔浮现 */
function ExploreHint() {
  const phase = useSceneStore((s) => s.phase)
  const pureMode = useGestureStore((s) => s.pureMode)
  const [auto, setAuto] = useState(false)
  const [moved, setMoved] = useState(false)
  const [hover, setHover] = useState(false)
  const [pinned, setPinned] = useState(false)

  useEffect(() => {
    if (phase !== 'explore') {
      setAuto(false)
      setMoved(false)
      setPinned(false)
      return
    }
    setAuto(true)
  }, [phase])

  useEffect(() => {
    if (phase !== 'explore') return
    const onMove = () => setMoved(true)
    window.addEventListener('keydown', onMove)
    window.addEventListener('pointerdown', onMove)
    return () => {
      window.removeEventListener('keydown', onMove)
      window.removeEventListener('pointerdown', onMove)
    }
  }, [phase])

  useEffect(() => {
    if (!moved) return
    const timer = window.setTimeout(() => setAuto(false), 4000)
    return () => window.clearTimeout(timer)
  }, [moved])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '?' || e.key === '/') setPinned((p) => !p)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (phase !== 'explore' || pureMode) return null
  const show = hover || pinned || auto

  return (
    <div
      className="absolute right-0 top-12 z-40 h-12 w-80"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <p
        className={`pointer-events-none absolute right-6 top-5 text-[11px] tracking-[0.25em] text-white/50 transition-opacity duration-1000 ${
          show ? 'opacity-100' : 'opacity-0'
        }`}
      >
        WASD / 方向键 行走 · 拖拽 环顾 · ? 提示
      </p>
    </div>
  )
}
