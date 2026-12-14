import { useInteractionStore } from '../store/useInteractionStore'
import { CocoaModal, CouponModal, LetterModal, NoteModal, WishModal } from './modals/SurpriseModals'
import { PhotoViewer } from './modals/PhotoViewer'
import { HomeModal } from './modals/HomeModal'
import { KeepsakeModal } from './modals/KeepsakeModal'
import { WhisperModal } from './modals/WhisperModal'

/** 根据当前打开的弹窗类型渲染对应内容 */
export function ModalManager() {
  const modal = useInteractionStore((s) => s.modal)
  if (!modal) return null
  switch (modal.type) {
    case 'home':
      return <HomeModal />
    case 'keepsake':
      return <KeepsakeModal id={modal.id} />
    case 'note':
      return <NoteModal />
    case 'photo':
      return <PhotoViewer index={modal.index} />
    case 'cocoa':
      return <CocoaModal />
    case 'coupon':
      return <CouponModal couponId={modal.couponId} />
    case 'letter':
      return <LetterModal />
    case 'wish':
      return <WishModal />
    case 'whisper':
      return <WhisperModal starId={modal.id} />
    default:
      return null
  }
}
