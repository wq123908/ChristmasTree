import { coupleConfig } from '../data/coupleConfig'
import type { SpotMeta } from '../data/spots'
import type { ModalState } from '../store/useInteractionStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'

/** 镜头推近到交互点后，再打开对应弹窗 */
export function flyAndOpen(spot: SpotMeta, modal: ModalState, delay = 650) {
  useSceneStore.getState().flyTo(spot.id, spot.camera.position, spot.camera.lookAt)
  const { flyTarget, isGalaxyMode } = useSceneStore.getState()
  window.setTimeout(() => {
    const scene = useSceneStore.getState()
    const ui = useInteractionStore.getState()
    if (scene.flyTarget === flyTarget && scene.isGalaxyMode === isGalaxyMode && !ui.modal) ui.openModal(modal)
  }, delay)
}

/** 抽取一张还没收藏的兑换券（优先从指定的几张里挑） */
export function pickCoupon(preferred: string[]): string {
  const { coupons } = coupleConfig
  const collected = useInteractionStore.getState().collected
  return (
    coupons.find((c) => preferred.includes(c.id) && !collected.includes(c.id))?.id ??
    coupons.find((c) => !collected.includes(c.id))?.id ??
    coupons[0].id
  )
}
