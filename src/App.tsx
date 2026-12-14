import { useRestoreFramePhoto } from './systems/framePhoto'
import { CapsuleLayer } from './components/CapsuleLayer'
import { ExploreChecklist } from './components/ExploreChecklist'
import { GestureController } from './components/GestureController'
import { GestureCursor } from './components/GestureCursor'
import { GestureGuide } from './components/GestureGuide'
import { ModalManager } from './components/ModalManager'
import { Toast } from './components/MusicPill'
import { Overlay } from './components/Overlay'
import { ReactionCam } from './components/ReactionCam'
import { TourBar } from './components/TourBar'
import { Scene } from './scene/Scene'
import { VoyageOverlay } from './components/VoyageOverlay'
import { isDestination } from './data/voyages'
import { useSceneStore } from './store/useSceneStore'

export default function App() {
  useRestoreFramePhoto()
  const phase = useSceneStore((s) => s.phase)
  return (
    <div className="relative h-full w-full overflow-hidden">
      <Scene />
      <CapsuleLayer />
      <Overlay />
      {!isDestination(phase) && <TourBar />}
      <ExploreChecklist />
      <Toast />
      <VoyageOverlay destination={isDestination(phase) ? phase : null} />
      <GestureGuide />
      <GestureController />
      <GestureCursor />
      <ReactionCam />
      <ModalManager />
    </div>
  )
}
