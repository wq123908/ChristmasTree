import { CapsuleLayer } from './components/CapsuleLayer'
import { ExploreChecklist } from './components/ExploreChecklist'
import { GestureController } from './components/GestureController'
import { GestureCursor } from './components/GestureCursor'
import { GestureGuide } from './components/GestureGuide'
import { GestureHintBar } from './components/GestureHintBar'
import { ModalManager } from './components/ModalManager'
import { MusicPill, Toast } from './components/MusicPill'
import { Overlay } from './components/Overlay'
import { ReactionCam } from './components/ReactionCam'
import { TopToolbar } from './components/TopToolbar'
import { TourBar } from './components/TourBar'
import { Scene } from './scene/Scene'

export default function App() {
  return (
    <div className="relative h-full w-full overflow-hidden">
      <Scene />
      <CapsuleLayer />
      <Overlay />
      <TourBar />
      <ExploreChecklist />
      <MusicPill />
      <Toast />
      <TopToolbar />
      <GestureHintBar />
      <GestureGuide />
      <GestureController />
      <GestureCursor />
      <ReactionCam />
      <ModalManager />
    </div>
  )
}
