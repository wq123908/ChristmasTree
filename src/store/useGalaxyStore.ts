import { create } from 'zustand'
import { WHISPER_STARS } from '../data/galaxyStars'

type GalaxyState = {
  /** 已点亮的密语星辰 id */
  litWhispers: string[]
  /** 已打开过的回忆主星 id */
  openedMemories: string[]
  /** 星座之心是否已点亮 */
  heartLit: boolean
  /** 镜头正在转向鹊桥，星座和流星雨还没开始 */
  finalePending: boolean
  /** 星座之心点亮时的流星雨是否正在进行 */
  finaleActive: boolean
  /** 浪漫彩蛋（金色流星雨）是否正在进行 */
  showerActive: boolean
  /** 每次自增都会触发一次 5 秒金色流星雨 */
  finaleNonce: number
  /** 每次自增都会触发一次浪漫彩蛋流星雨 */
  showerNonce: number
  openMemoryStar: (id: string) => void
  lightWhisper: (id: string) => void
  triggerFinale: () => void
  startFinale: () => void
  endFinale: () => void
  triggerShower: () => void
  endShower: () => void
}

/** 星河里可交互主星的点亮状态（跨星河/圣诞树切换保留进度） */
export const useGalaxyStore = create<GalaxyState>((set, get) => ({
  litWhispers: [],
  openedMemories: [],
  heartLit: false,
  finalePending: false,
  finaleActive: false,
  showerActive: false,
  finaleNonce: 0,
  showerNonce: 0,
  openMemoryStar: (id) =>
    set((s) => (s.openedMemories.includes(id) ? s : { openedMemories: [...s.openedMemories, id] })),
  lightWhisper: (id) => {
    const { litWhispers } = get()
    if (litWhispers.includes(id)) return
    const next = [...litWhispers, id]
    set({ litWhispers: next })
    // 四颗密语星全部点亮时，自动触发星座之心
    if (next.length === WHISPER_STARS.length) get().triggerFinale()
  },
  triggerFinale: () => {
    if (!get().finaleActive && !get().finalePending) set({ finalePending: true })
  },
  startFinale: () => {
    if (!get().finalePending) return
    set((s) => ({ heartLit: true, finalePending: false, finaleActive: true, finaleNonce: s.finaleNonce + 1 }))
  },
  endFinale: () => set({ finalePending: false, finaleActive: false }),
  triggerShower: () => set((s) => ({ showerActive: true, showerNonce: s.showerNonce + 1 })),
  endShower: () => set({ showerActive: false }),
}))


// 开发模式下暴露，便于在控制台或自动化测试里读取状态
if (import.meta.env.DEV) {
  ;(window as unknown as Record<string, unknown>)['__galaxyStore'] = useGalaxyStore
}
