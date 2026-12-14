import { useInteractionStore } from '../store/useInteractionStore'
import { House, Sparkles } from 'lucide-react'
import { tourSpots } from '../data/tourSpots'
import { bedroomViews } from '../scene/zones/Bedrooms'
import { GALAXY_CAMERA } from '../scene/layout'
import { useGestureStore } from '../store/useGestureStore'
import { useSceneStore } from '../store/useSceneStore'

/**
 * 底部电影级极简文字导航：无背景框，仅用极淡黑色渐变托底；选中项下方亮起香槟金流光细线。
 * 导航末尾是「化作星河 / 凝聚圣诞树」触发器。
 */
export function TourBar() {
  const phase = useSceneStore((s) => s.phase)
  const activeSpotId = useSceneStore((s) => s.activeSpotId)
  const flyTo = useSceneStore((s) => s.flyTo)
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const toggleGalaxy = useSceneStore((s) => s.toggleGalaxy)
  const pureMode = useGestureStore((s) => s.pureMode)
  const visible = phase === 'explore' && !pureMode
  const gameRoom = bedroomViews.find((room) => room.id === 'second')!
  const master = bedroomViews.find((room) => room.id === 'master')!
  const views = isGalaxyMode ? [{ id: 'bridge', label: '回到鹊桥', ...GALAXY_CAMERA }]
    : [...tourSpots.slice(0, 3), { ...gameRoom, label: '电竞房' }, master, ...tourSpots.slice(3)]

  return (
    <div
      inert={!visible}
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-40 transition-opacity duration-1000 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="bottom-veil h-32 w-full" />
      <nav className="absolute inset-x-0 bottom-0 flex justify-center px-4 pb-5">
        <div className="pointer-events-auto flex max-w-full items-center gap-4 px-2 sm:gap-6 lg:gap-8">
          {!isGalaxyMode && <button type="button" onClick={() => useInteractionStore.getState().openModal({type:'home'})}
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] tracking-widest text-[#f4d9af] glass-luxe-soft hover:bg-white/10">
            <House className="h-4 w-4" strokeWidth={1.4} />全屋漫游
          </button>}
          <div className="flex min-w-0 items-center gap-6 overflow-x-auto py-1 sm:gap-6 lg:gap-8 [scrollbar-width:none]">
            {views.map((spot) => {
              const active = activeSpotId === spot.id
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => flyTo(spot.id, spot.position, spot.lookAt)}
                  className={`relative shrink-0 py-1 text-[13px] sm:text-sm tracking-[0.2em] transition-colors duration-500 cursor-pointer ${
                    active ? 'text-[#E8D5B7]' : 'text-white/70 hover:text-white/80'
                  }`}
                >
                  {spot.label}
                  <span
                    className={`pointer-events-none absolute inset-x-0 -bottom-0.5 h-px gold-line transition-opacity duration-500 ${
                      active ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              )
            })}
          </div>

          <span className="h-3.5 w-px shrink-0 bg-white/15" />

          {/* 化作星河 / 凝聚圣诞树 */}
          <button
            type="button"
            onClick={toggleGalaxy}
            className={`relative flex shrink-0 items-center gap-2 py-1 text-[13px] sm:text-sm tracking-[0.2em] transition-colors duration-500 cursor-pointer ${
              isGalaxyMode ? 'text-[#E8D5B7]' : 'text-white/70 hover:text-[#E8D5B7]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.25} />
            {isGalaxyMode ? '凝聚圣诞树' : '化作星河'}
            <span
              className={`pointer-events-none absolute inset-x-0 -bottom-0.5 h-px gold-line transition-opacity duration-500 ${
                isGalaxyMode ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </button>
        </div>
      </nav>
    </div>
  )
}
