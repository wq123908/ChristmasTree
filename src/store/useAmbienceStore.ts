import { create } from 'zustand'

export type SkyMode = 'snow' | 'aurora' | 'stars'

type AmbienceState = {
  /** 台灯切到「浪漫微醺暗光」 */
  lampDim: boolean
  /** 书桌香薰蜡烛是否点燃 */
  candleLit: boolean
  /** 窗外天色：雪夜 / 极光夜 / 繁星夜 */
  skyMode: SkyMode
  /** 每次自增都会召唤一颗许愿流星 */
  meteorNonce: number
  /** 留白未来相框里挂上的本地照片（本次会话有效） */
  futurePhoto: string | null
  /** 唱片机是否在播放 */
  musicPlaying: boolean
  /** 当前曲目序号 */
  trackIndex: number
  toggleLamp: () => void
  toggleCandle: () => void
  setSkyMode: (mode: SkyMode) => void
  summonMeteor: () => void
  setFuturePhoto: (url: string | null) => void
  setMusic: (playing: boolean, trackIndex?: number) => void
}

export const useAmbienceStore = create<AmbienceState>((set) => ({
  lampDim: false,
  candleLit: true,
  skyMode: 'snow',
  meteorNonce: 0,
  futurePhoto: null,
  musicPlaying: false,
  trackIndex: 0,
  toggleLamp: () => set((s) => ({ lampDim: !s.lampDim })),
  toggleCandle: () => set((s) => ({ candleLit: !s.candleLit })),
  setSkyMode: (mode) => set({ skyMode: mode }),
  summonMeteor: () => set((s) => ({ meteorNonce: s.meteorNonce + 1 })),
  setFuturePhoto: (url) => set({ futurePhoto: url }),
  setMusic: (playing, trackIndex) =>
    set((s) => ({ musicPlaying: playing, trackIndex: trackIndex ?? s.trackIndex })),
}))
