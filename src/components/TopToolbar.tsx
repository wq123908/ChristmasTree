import { useEffect, useRef } from 'react'
import { Camera, Circle, Eye, EyeOff, Hand, Loader2, Square } from 'lucide-react'
import { startRecording, stopRecording } from '../systems/screenRecorder'
import { useGestureStore } from '../store/useGestureStore'
import { useInteractionStore } from '../store/useInteractionStore'

const iconButton = (active: boolean) =>
  `rounded-full p-2 transition-colors duration-300 cursor-pointer ${active ? 'text-[#E8D5B7]' : 'text-white/50 hover:text-white/85'}`

/** 顶部极简工具栏：同框镜头 / 手势魔法 / 纯净视图 / 录制回忆（均为极细线条图标） */
export function TopToolbar() {
  const cameraOn = useGestureStore((s) => s.cameraOn)
  const gestureOn = useGestureStore((s) => s.gestureOn)
  const status = useGestureStore((s) => s.status)
  const message = useGestureStore((s) => s.message)
  const pureMode = useGestureStore((s) => s.pureMode)
  const recording = useGestureStore((s) => s.recording)
  const seconds = useGestureStore((s) => s.recordingSeconds)
  const showToast = useInteractionStore((s) => s.showToast)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (!recording) return
    timer.current = window.setInterval(() => useGestureStore.getState().tickRecording(), 1000)
    return () => {
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [recording])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && useGestureStore.getState().pureMode) useGestureStore.getState().setPureMode(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggleRecording = async () => {
    if (recording) {
      stopRecording()
      return
    }
    try {
      await startRecording(() => useGestureStore.getState().setRecording(false))
      useGestureStore.getState().setRecording(true)
    } catch {
      showToast('无法开始录屏，请允许浏览器共享屏幕')
    }
  }

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const statusText = gestureOn && status === 'loading' ? message : gestureOn && status === 'error' ? message : null

  return (
    <div className={`absolute right-5 top-5 z-40 flex flex-col items-end gap-2 transition-opacity duration-500 ${pureMode ? 'opacity-0 hover:opacity-100' : ''}`}>
      <div className="flex items-center gap-0.5 rounded-full px-1.5 py-1 glass-luxe-soft">
        <button type="button" onClick={() => useGestureStore.getState().setCameraOn(!cameraOn)} aria-label="同框镜头" title="同框镜头" className={iconButton(cameraOn)}>
          <Camera className="h-4 w-4" strokeWidth={1.25} />
        </button>
        <button type="button" onClick={() => useGestureStore.getState().setGestureOn(!gestureOn)} aria-label="手势魔法" title="手势魔法" className={iconButton(gestureOn)}>
          {gestureOn && status === 'loading' ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.25} />
          ) : (
            <Hand className="h-4 w-4" strokeWidth={1.25} />
          )}
        </button>
        <span className="mx-1 h-3.5 w-px bg-white/15" />
        <button
          type="button"
          onClick={() => useGestureStore.getState().setPureMode(!pureMode)}
          aria-label={pureMode ? '退出纯净视图' : '纯净视图'}
          title={pureMode ? '退出纯净视图' : '纯净视图'}
          className={iconButton(pureMode)}
        >
          {pureMode ? <EyeOff className="h-4 w-4" strokeWidth={1.25} /> : <Eye className="h-4 w-4" strokeWidth={1.25} />}
        </button>
        <button type="button" onClick={toggleRecording} aria-label={recording ? '停止录制并保存' : '录制回忆'} title={recording ? '停止录制并保存' : '录制回忆'} className={iconButton(recording)}>
          {recording ? <Square className="h-3.5 w-3.5" strokeWidth={1.25} /> : <Circle className="h-4 w-4" strokeWidth={1.25} />}
        </button>
        {recording && (
          <span className="flex items-center gap-1.5 pr-2 pl-1 text-[10px] tracking-[0.2em] text-[#E8D5B7]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E8D5B7]" />
            {clock}
          </span>
        )}
      </div>
      {statusText && <p className="pr-2 text-[10px] tracking-[0.2em] text-[#E8D5B7]/70 drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)]">{statusText}</p>}
    </div>
  )
}
