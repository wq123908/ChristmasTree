import { create } from 'zustand'

export type ScenePhase = 'porch' | 'opening' | 'intro' | 'explore'

export type FlyTarget = {
  /** 目标机位 */
  position: [number, number, number]
  /** 目标朝向看向的点 */
  lookAt: [number, number, number]
  /** 用于区分重复点击同一导览点 */
  nonce: number
}

type SceneState = {
  phase: ScenePhase
  doorOpen: boolean
  /** 圣诞树 ⇄ 星河：true 时圣诞树解构为漫天星河 */
  isGalaxyMode: boolean
  flyTarget: FlyTarget | null
  activeSpotId: string | null
  openDoor: () => void
  enterExplore: () => void
  setGalaxyMode: (on: boolean) => void
  toggleGalaxy: () => void
  flyTo: (spotId: string, position: [number, number, number], lookAt: [number, number, number]) => void
  clearActiveSpot: () => void
}

export const useSceneStore = create<SceneState>((set) => ({
  phase: 'porch',
  doorOpen: false,
  isGalaxyMode: false,
  flyTarget: null,
  activeSpotId: null,
  openDoor: () =>
    set((s) => (s.phase === 'porch' ? { phase: 'opening', doorOpen: true } : s)),
  enterExplore: () => set({ phase: 'explore' }),
  setGalaxyMode: (on) => set({ isGalaxyMode: on }),
  toggleGalaxy: () => set((s) => ({ isGalaxyMode: !s.isGalaxyMode })),
  flyTo: (spotId, position, lookAt) =>
    set((s) => ({ flyTarget: { position, lookAt, nonce: (s.flyTarget?.nonce ?? 0) + 1 }, activeSpotId: spotId })),
  clearActiveSpot: () => set({ activeSpotId: null }),
}))


// 开发模式下暴露，便于在控制台或自动化测试里读取状态
if (import.meta.env.DEV) {
  ;(window as unknown as Record<string, unknown>)['__sceneStore'] = useSceneStore
}
