import { create } from 'zustand'
import type { SpotMeta } from '../data/spots'

export type ModalState =
  | { type: 'note' }
  | { type: 'photo'; index: number }
  | { type: 'cocoa' }
  | { type: 'coupon'; couponId: string }
  | { type: 'letter' }
  | { type: 'wish' }
  | { type: 'whisper'; id: string }
  | null

type RegisteredSpot = SpotMeta & { onTrigger: () => void }

type InteractionState = {
  /** 已注册的可交互点（由 <InteractiveSpot> 挂载时登记） */
  spots: Record<string, RegisteredSpot>
  /** 鼠标悬停锁定的交互点 */
  hoveredId: string | null
  /** 手势光标锁定的交互点（阶段 4 手势模式接入） */
  focusedId: string | null
  /** 是否处于手势模式：决定胶囊文案显示 [点击] 还是 [捏合] */
  gestureMode: boolean
  /** 已发现的小惊喜 id */
  discovered: string[]
  /** 已收藏的兑换券 id */
  collected: string[]
  /** 当前打开的弹窗；非 null 时暂停漫游 */
  modal: ModalState
  /** 轻提示文案 */
  toast: string | null
  /** 临时隐藏提示的交互点（例如星河态下已消散的圣诞树） */
  hiddenIds: string[]
  register: (spot: SpotMeta, onTrigger: () => void) => void
  unregister: (id: string) => void
  setHover: (id: string | null) => void
  setFocus: (id: string | null) => void
  setGestureMode: (on: boolean) => void
  discover: (id: string) => void
  collect: (couponId: string) => void
  openModal: (modal: ModalState) => void
  closeModal: () => void
  showToast: (message: string) => void
  clearToast: () => void
  setSpotHidden: (id: string, hidden: boolean) => void
}

export const useInteractionStore = create<InteractionState>((set) => ({
  spots: {},
  hoveredId: null,
  focusedId: null,
  gestureMode: false,
  discovered: [],
  collected: [],
  modal: null,
  toast: null,
  hiddenIds: [],
  register: (spot, onTrigger) =>
    set((s) => ({ spots: { ...s.spots, [spot.id]: { ...spot, onTrigger } } })),
  unregister: (id) =>
    set((s) => {
      const next = { ...s.spots }
      delete next[id]
      return { spots: next, hoveredId: s.hoveredId === id ? null : s.hoveredId }
    }),
  setHover: (id) => set({ hoveredId: id }),
  setFocus: (id) => set({ focusedId: id }),
  setGestureMode: (on) => set({ gestureMode: on }),
  discover: (id) =>
    set((s) => (s.discovered.includes(id) ? s : { discovered: [...s.discovered, id] })),
  collect: (couponId) =>
    set((s) => (s.collected.includes(couponId) ? s : { collected: [...s.collected, couponId] })),
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
  showToast: (message) => set({ toast: message }),
  setSpotHidden: (id, hidden) =>
    set((s) => ({
      hiddenIds: hidden ? (s.hiddenIds.includes(id) ? s.hiddenIds : [...s.hiddenIds, id]) : s.hiddenIds.filter((x) => x !== id),
    })),
  clearToast: () => set({ toast: null }),
}))


// 开发模式下暴露，便于在控制台或自动化测试里读取状态
if (import.meta.env.DEV) {
  ;(window as unknown as Record<string, unknown>)['__interactionStore'] = useInteractionStore
}
