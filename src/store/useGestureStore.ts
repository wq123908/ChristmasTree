import { create } from 'zustand'
import type { GestureMode } from '../systems/gestureClassifier'

export type GestureStatus = 'idle' | 'loading' | 'ready' | 'error'

type GestureState = {
  /** 同框镜头是否开启 */
  cameraOn: boolean
  /** 手势魔法是否开启 */
  gestureOn: boolean
  status: GestureStatus
  /** 加载状态或错误提示文案 */
  message: string | null
  /** 纯净录屏视图 */
  pureMode: boolean
  /** 浏览器本地录屏中 */
  recording: boolean
  recordingSeconds: number
  handDetected: boolean
  dim: boolean
  mode: GestureMode
  /** 15 秒手势微引导 */
  guideOpen: boolean
  guideDone: boolean
  setCameraOn: (on: boolean) => void
  setGestureOn: (on: boolean) => void
  setStatus: (status: GestureStatus, message?: string | null) => void
  setPureMode: (on: boolean) => void
  setRecording: (on: boolean) => void
  tickRecording: () => void
  setHand: (detected: boolean, mode: GestureMode, dim: boolean) => void
  setGuideOpen: (open: boolean) => void
  setGuideDone: (done: boolean) => void
}

export const useGestureStore = create<GestureState>((set) => ({
  cameraOn: false,
  gestureOn: false,
  status: 'idle',
  message: null,
  pureMode: false,
  recording: false,
  recordingSeconds: 0,
  handDetected: false,
  dim: false,
  mode: 'none',
  guideOpen: false,
  guideDone: false,
  setCameraOn: (on) => set({ cameraOn: on }),
  setGestureOn: (on) => set({ gestureOn: on }),
  setStatus: (status, message = null) => set({ status, message }),
  setPureMode: (on) => set({ pureMode: on }),
  setRecording: (on) => set({ recording: on, recordingSeconds: 0 }),
  tickRecording: () => set((s) => ({ recordingSeconds: s.recordingSeconds + 1 })),
  setHand: (detected, mode, dim) =>
    set((s) => (s.handDetected === detected && s.mode === mode && s.dim === dim ? s : { handDetected: detected, mode, dim })),
  setGuideOpen: (open) => set({ guideOpen: open }),
  setGuideDone: (done) => set({ guideDone: done }),
}))
