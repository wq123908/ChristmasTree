import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useSceneStore } from '../store/useSceneStore'
import { useGestureStore } from '../store/useGestureStore'
import { journeys, type Destination } from '../data/voyages'
import { shotSeconds } from '../scene/voyages/opening'
import { GestureHintBar } from './GestureHintBar'
import { TopToolbar } from './TopToolbar'
import { MusicPill } from './MusicPill'

function hintDelay(destination: Destination) {
  if (destination === 'wetland') return 4300
  // 岸边多等一会儿，让双尾流星完整划过。
  return shotSeconds[destination] * 1000 + (destination === 'tide' ? 4700 : 1200)
}

/** 工具栏一直挂载，避免打断录制。看风景时移开控件，移动鼠标或按键即可唤回。 */
export function VoyageOverlay({ destination }: { destination: Destination | null }) {
  const [awake, setAwake] = useState(false)
  const recording = useGestureStore((s) => s.recording)
  const gestures = useGestureStore((s) => s.gestureOn)
  const cinematic = destination !== null && destination !== 'wetland'
  useEffect(() => {
    if (!cinematic) return
    let fade: number
    const reveal = () => {
      setAwake(true)
      window.clearTimeout(fade)
      fade = window.setTimeout(() => setAwake(false), 3200)
    }
    const hint = window.setTimeout(reveal, hintDelay(destination))
    window.addEventListener('pointermove', reveal)
    window.addEventListener('pointerdown', reveal)
    window.addEventListener('keydown', reveal)
    return () => {
      window.clearTimeout(hint)
      window.clearTimeout(fade)
      window.removeEventListener('pointermove', reveal)
      window.removeEventListener('pointerdown', reveal)
      window.removeEventListener('keydown', reveal)
      setAwake(false)
    }
  }, [cinematic, destination])
  return <>
    <div className="contents" data-voyage-quiet={cinematic && !awake && !recording && !gestures}>
      <MusicPill />
      <TopToolbar />
      <GestureHintBar />
      {destination && <BackButton destination={destination} />}
    </div>
    {destination && !gestures && <Hint key={destination} destination={destination} />}
  </>
}

function BackButton({ destination }: { destination: Destination }) {
  const leave = useSceneStore((s) => s.leaveVoyage)
  const { back } = journeys[destination]
  const pure = useGestureStore((s) => s.pureMode)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.repeat && !pure && !useGestureStore.getState().guideOpen) leave()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [leave, pure])
  if (pure) return null
  return (
    <button type="button" onClick={leave} title={back + '（Esc）'}
      className="absolute left-5 top-5 z-40 flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs tracking-[0.22em] text-white/85 glass-luxe-soft transition hover:text-white">
      <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.4} /> {back}
    </button>
  )
}

function Hint({ destination }: { destination: Destination }) {
  const { tap, heart } = journeys[destination]
  const pure = useGestureStore((s) => s.pureMode)
  const [hint, setHint] = useState(false)
  useEffect(() => {
    const delay = hintDelay(destination)
    const show = window.setTimeout(() => setHint(true), delay)
    const hide = window.setTimeout(() => setHint(false), delay + 6200)
    return () => { window.clearTimeout(show); window.clearTimeout(hide) }
  }, [destination])
  if (pure) return null
  return (
    <div className={`pointer-events-none absolute inset-x-0 bottom-8 px-4 text-center text-xs leading-loose tracking-[0.18em] text-white/85 drop-shadow-[0_1px_5px_#001325] transition-opacity duration-1000 ${hint ? 'opacity-100' : 'opacity-0'}`}>
      WASD 漫步　·　拖动环顾　·　{tap}　·　双击{heart}　·　Esc 返回
    </div>
  )
}
