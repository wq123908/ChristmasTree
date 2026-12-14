import { create } from 'zustand'
import type { SpotMeta } from '../data/spots'
import { memories } from '../data/memories'
import { isDestination, type Destination } from '../data/voyages'
import { useGalaxyStore } from './useGalaxyStore'
import { useSceneStore } from './useSceneStore'

export type ModalState =
  | { type: 'note' }
  | { type: 'keepsake'; id: string }
  | { type: 'home' }
  | { type: 'photo'; index: number }
  | { type: 'cocoa' }
  | { type: 'coupon'; couponId: string }
  | { type: 'letter' }
  | { type: 'wish' }
  | { type: 'whisper'; id: string }
  | null

/** 预热和合上卡片用同一个入口判断。相册以最后停留的画面为准。 */
export function destinationFor(modal: ModalState): Destination | null {
  if (modal?.type === 'wish') return 'wetland'
  if (modal?.type === 'keepsake') {
    if (modal.id === 'studio') return 'meadow'
    if (modal.id === 'second') return 'clouds'
  }
  if (modal?.type === 'photo' && memories[modal.index]?.id === 'seaside') return 'tide'
  return null
}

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
  checkedWishes: number[]
  toggleWish: (index: number) => void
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
  stepPhoto: (direction: number) => void
  closeModal: () => void
  showToast: (message: string) => void
  clearToast: () => void
  setSpotHidden: (id: string, hidden: boolean) => void
}

function readTickets(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem('christmas.tickets') ?? '[]')
    if (Array.isArray(ids)) return ids.filter((id) => typeof id === 'string')
  } catch { /* 无本地存储时，券包只在当前页面使用。 */ }
  return []
}

export const useInteractionStore = create<InteractionState>((set, get) => ({
  spots: {},
  hoveredId: null,
  focusedId: null,
  gestureMode: false,
  discovered: [],
  checkedWishes: [],
  toggleWish: (index) => set(({ checkedWishes: list }) => ({
    checkedWishes: list.includes(index) ? list.filter((i) => i !== index) : [...list, index],
  })),
  collected: readTickets(),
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
    set((s) => {
      if (s.collected.includes(couponId)) return s
      const collected = [...s.collected, couponId]
      try { localStorage.setItem('christmas.tickets', JSON.stringify(collected)) } catch { /* 本次仍可查看。 */ }
      return { collected }
    }),
  openModal: (modal) => {
    if (!isDestination(useSceneStore.getState().phase)) set({ modal })
  },
  stepPhoto: (direction) => set((s) => {
    if (s.modal?.type !== 'photo') return s
    const total = memories.length + 1
    return { modal: { type: 'photo', index: (s.modal.index + direction + total) % total } }
  }),
  closeModal: () => {
    const { modal } = get()
    // 来自星河的同一张照片仍留在星河，不能打断她点星的过程。
    const scene = useSceneStore.getState()
    const destination = destinationFor(modal)
    if (destination && scene.phase === 'explore' && !scene.isGalaxyMode) {
      set({ modal: null, hoveredId: null, focusedId: null, toast: null })
      scene.enterVoyage(destination)
      return
    }
    set({ modal: null })
    // 第四颗密语星会触发流星雨，等她合上卡片再点亮。鼠标、Esc 和手势共用这个入口。
    if (modal?.type === 'whisper') useGalaxyStore.getState().lightWhisper(modal.id)
  },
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
