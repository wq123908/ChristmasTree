import { useEffect } from 'react'
import { Music, Pause, SkipForward } from 'lucide-react'
import { coupleConfig } from '../data/coupleConfig'
import { useAmbienceStore } from '../store/useAmbienceStore'
import { useGestureStore } from '../store/useGestureStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { musicEngine } from '../systems/musicBox'

/** 唱片机播放时右上角的小控制条：切歌 / 暂停 */
export function MusicPill() {
  const playing = useAmbienceStore((s) => s.musicPlaying)
  const trackIndex = useAmbienceStore((s) => s.trackIndex)
  const setMusic = useAmbienceStore((s) => s.setMusic)
  const showToast = useInteractionStore((s) => s.showToast)
  const pureMode = useGestureStore((s) => s.pureMode)

  if (!playing || pureMode) return null
  const { playlist } = coupleConfig
  const item = playlist[trackIndex % playlist.length]

  const next = () => {
    const index = (trackIndex + 1) % playlist.length
    musicEngine.play(playlist[index])
    setMusic(true, index)
    showToast(`切到下一首 · ${playlist[index].title}`)
  }
  const pause = () => {
    musicEngine.stop()
    setMusic(false)
  }

  return (
    <div className="absolute right-5 top-24 z-40 flex items-center gap-2.5 rounded-full px-4 py-1.5 text-[11px] tracking-[0.2em] text-[#E8D5B7] glass-luxe-soft">
      <Music className="h-3.5 w-3.5" strokeWidth={1.25} />
      <span>{item.title}</span>
      <button type="button" onClick={next} aria-label="下一首" className="rounded-full p-1 text-white/60 transition hover:text-[#E8D5B7] cursor-pointer">
        <SkipForward className="h-3.5 w-3.5" strokeWidth={1.25} />
      </button>
      <button type="button" onClick={pause} aria-label="暂停" className="rounded-full p-1 text-white/60 transition hover:text-[#E8D5B7] cursor-pointer">
        <Pause className="h-3.5 w-3.5" strokeWidth={1.25} />
      </button>
    </div>
  )
}

/** 顶部轻提示：几秒后自动消失 */
export function Toast() {
  const toast = useInteractionStore((s) => s.toast)
  const clearToast = useInteractionStore((s) => s.clearToast)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(clearToast, 2600)
    return () => window.clearTimeout(timer)
  }, [toast, clearToast])

  if (!toast) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
      <div className="flex items-center gap-2.5 rounded-full px-5 py-2 text-xs tracking-[0.22em] text-[#E8D5B7] glass-luxe-soft animate-rise-in">
        <span className="text-[10px]">✦</span>
        <span>{toast}</span>
      </div>
    </div>
  )
}
