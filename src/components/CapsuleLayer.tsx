import { SPOT_LIST } from '../data/spots'
import { capsuleElements } from '../scene/capsuleRegistry'
import { useInteractionStore } from '../store/useInteractionStore'

/**
 * 所有交互点的空间胶囊，统一渲染在一个 DOM 叠加层里（不创建多个 React 根）。
 * 位置与显隐由 Canvas 内的 SpotCapsules 每帧投影驱动，这里只负责内容。
 * 星河主星使用极简无框衬线小字，其余交互点使用细边框毛玻璃胶囊。
 */
export function CapsuleLayer() {
  const hoveredId = useInteractionStore((s) => s.hoveredId)
  const focusedId = useInteractionStore((s) => s.focusedId)
  const gestureMode = useInteractionStore((s) => s.gestureMode)

  return (
    <div id="cue-layer" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {SPOT_LIST.map((spot) => {
        const active = hoveredId === spot.id || focusedId === spot.id
        const Icon = spot.icon
        return (
          <div
            key={spot.id}
            ref={(el) => {
              capsuleElements[spot.id] = el
            }}
            className="group absolute left-0 top-0 transition-opacity duration-500 will-change-transform"
            style={{ opacity: 0, visibility: 'hidden' }}
          >
            {spot.plain ? (
              <div className="flex flex-col items-center">
                <div
                  className={`flex items-center gap-2 text-[13px] tracking-[0.22em] whitespace-nowrap drop-shadow-[0_1px_10px_rgba(0,0,0,0.9)] ${
                    active ? 'text-[#FFF8EC]' : 'text-[#E8D5B7]/85'
                  }`}
                >
                  <span>{spot.name}</span>
                  {active && (
                    <span className="border-l border-white/20 pl-2.5 text-[10px] text-white/60">
                      {gestureMode ? '[停稳或捏合]' : '[点击]'} {spot.action}
                    </span>
                  )}
                </div>
                <span className="mt-1 h-3 w-px bg-gradient-to-b from-[#E8D5B7]/50 to-transparent" />
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] tracking-[0.2em] text-[#E8D5B7] whitespace-nowrap glass-luxe-soft">
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.25} />
                  <span className="group-data-[souvenir]:hidden">{spot.name}</span>
                  <span data-return-name className="hidden group-data-[souvenir]:inline" />
                  {active && (
                    <span className="ml-0.5 border-l border-white/15 pl-2.5 text-white/60">
                      {gestureMode ? '[停稳或捏合]' : '[点击]'} <span className="group-data-[souvenir]:hidden">{spot.action}</span>
                      <span className="hidden group-data-[souvenir]:inline">再去一次</span>
                    </span>
                  )}
                </div>
                <span className="h-2.5 w-px bg-gradient-to-b from-[#E8D5B7]/45 to-transparent" />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
