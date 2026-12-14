import type { Zone } from '../data/apartment'
import { isDestination, type Destination } from '../data/voyages'
import { create } from 'zustand'

export type ScenePhase = 'porch' | 'opening' | 'intro' | 'explore' | Destination

export type FlyTarget = {
  /** 目标机位 */
  position: [number, number, number]
  /** 目标朝向看向的点 */
  lookAt: [number, number, number]
  /** 用于区分重复点击同一导览点 */
  nonce: number
}

type SceneState = {
  currentRoom: Zone
  phase: ScenePhase
  doorOpen: boolean
  /** 圣诞树 ⇄ 星河：true 时圣诞树解构为漫天星河 */
  isGalaxyMode: boolean
  visited: Destination[]
  flyTarget: FlyTarget | null
  activeSpotId: string | null
  openDoor: () => void
  enterExplore: () => void
  enterVoyage: (destination: Destination) => void
  leaveVoyage: () => void
  setGalaxyMode: (on: boolean) => void
  toggleGalaxy: () => void
  flyTo: (spotId: string, position: [number, number, number], lookAt: [number, number, number]) => void
  clearActiveSpot: () => void
}

export const useSceneStore = create<SceneState>((set) => ({
  currentRoom: 'living',
  phase: 'porch',
  doorOpen: false,
  isGalaxyMode: false,
  visited: [],
  flyTarget: null,
  activeSpotId: null,
  openDoor: () =>
    set((s) => (s.phase === 'porch' ? { phase: 'opening', doorOpen: true } : s)),
  enterExplore: () => set({ phase: 'explore' }),
  enterVoyage: (destination) => set((s) => s.phase === 'explore' && !s.isGalaxyMode ? { phase: destination } : s),
  leaveVoyage: () => set((s) => {
    if (!isDestination(s.phase)) return s
    const visited = s.visited.includes(s.phase) ? s.visited : [...s.visited, s.phase]
    return { phase: 'explore', visited }
  }),
  setGalaxyMode: (on) => set((s) => isDestination(s.phase) ? s : { isGalaxyMode: on, activeSpotId: null }),
  toggleGalaxy: () => set((s) => isDestination(s.phase) ? s : { isGalaxyMode: !s.isGalaxyMode, activeSpotId: null }),
  flyTo: (spotId, position, lookAt) =>
    set((s) => isDestination(s.phase) ? s : { flyTarget: { position, lookAt, nonce: (s.flyTarget?.nonce ?? 0) + 1 }, activeSpotId: spotId }),
  clearActiveSpot: () => set({ activeSpotId: null }),
}))


// 开发模式下暴露，便于在控制台或自动化测试里读取状态
if (import.meta.env.DEV) {
  ;(window as unknown as Record<string, unknown>)['__sceneStore'] = useSceneStore
}
