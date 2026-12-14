import { create } from 'zustand'

export type SkyMode = 'snow' | 'aurora' | 'stars'

export const moods = {
  home: { label: '回家', light: 1, sky: 'snow', dim: false, candle: true, curtains: false },
  dinner: { label: '烛光', light: 0.56, sky: 'aurora', dim: true, candle: true, curtains: false },
  reading: { label: '阅读', light: 1.42, sky: 'snow', dim: false, candle: false, curtains: false },
  sleep: { label: '晚安', light: 0.32, sky: 'stars', dim: true, candle: false, curtains: true },
} as const
export type Mood = keyof typeof moods

export const qualities = {
  smooth: { label: '流畅', pixels: 1_350_000, maxRatio: 1 },
  balanced: { label: '均衡', pixels: 2_450_000, maxRatio: 1.6 },
  fine: { label: '精细', pixels: 4_500_000, maxRatio: 2 },
} as const
export type Quality = keyof typeof qualities

function savedQuality(): Quality {
  try {
    const choice = localStorage.getItem('christmas.quality')
    if (choice === 'smooth' || choice === 'fine') return choice
  } catch { /* 隐私模式仍可切换画质。 */ }
  return 'balanced'
}

type AmbienceState = {
  quality: Quality
  setQuality: (quality: Quality) => void
  tvOn: boolean
  pcOn: boolean
  bedsideOn: boolean
  togglePC: () => void
  toggleBedside: () => void
  floorLampOn: boolean
  toggleFloorLamp: () => void
  acOn: boolean
  toggleTV: () => void
  toggleAC: () => void
  mood: Mood
  curtains: boolean
  toggleCurtains: () => void
  setMood: (mood: Mood) => void
  /** 台灯切到「浪漫微醺暗光」 */
  lampDim: boolean
  /** 书桌香薰蜡烛是否点燃 */
  candleLit: boolean
  /** 窗外天色：雪夜 / 极光夜 / 繁星夜 */
  skyMode: SkyMode
  /** 每次自增都会召唤一颗许愿流星 */
  meteorNonce: number
  /** 留白未来相框里挂上的本地照片（由 framePhoto 在本地浏览器恢复） */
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
  quality: savedQuality(),
  setQuality: (quality) => {
    try { localStorage.setItem('christmas.quality',quality) } catch { /* 仅本次生效。 */ }
    set({quality})
  },
  tvOn: true,
  pcOn: true,
  bedsideOn: true,
  togglePC: () => set((s) => ({ pcOn: !s.pcOn })),
  toggleBedside: () => set((s) => ({ bedsideOn: !s.bedsideOn })),
  floorLampOn: true,
  toggleFloorLamp: () => set((s) => ({ floorLampOn: !s.floorLampOn })),
  acOn: true,
  toggleTV: () => set((s) => ({ tvOn: !s.tvOn })),
  toggleAC: () => set((s) => ({ acOn: !s.acOn })),
  mood: 'home',
  curtains: false,
  toggleCurtains: () => set((state) => ({ curtains: !state.curtains })),
  setMood: (mood) => {
    const settings = moods[mood]
    set({
      mood, tvOn: mood !== 'sleep', floorLampOn: mood !== 'sleep',
      pcOn: mood !== 'sleep', bedsideOn: mood !== 'sleep',
      skyMode: settings.sky, lampDim: settings.dim, candleLit: settings.candle, curtains: settings.curtains,
    })
  },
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
