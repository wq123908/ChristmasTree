import { useState } from 'react'
import { Check, Sparkles, Ticket } from 'lucide-react'
import { coupleConfig } from '../data/coupleConfig'
import { HERO_STARS, TOTAL_HERO_STARS, type HeroStar } from '../data/galaxyStars'
import { COUNTED_SPOTS, TOTAL_SURPRISES } from '../data/spots'
import { useGalaxyStore } from '../store/useGalaxyStore'
import { useGestureStore } from '../store/useGestureStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'

/**
 * 左上角「探索小清单」：圣诞树态显示已发现的小惊喜数量；
 * 星河态同步显示「✦ 已点亮星辰 X / 11」。展开后可一键飞镜定位。
 */
export function ExploreChecklist() {
  const phase = useSceneStore((s) => s.phase)
  const flyTo = useSceneStore((s) => s.flyTo)
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const discovered = useInteractionStore((s) => s.discovered)
  const collected = useInteractionStore((s) => s.collected)
  const litWhispers = useGalaxyStore((s) => s.litWhispers)
  const openedMemories = useGalaxyStore((s) => s.openedMemories)
  const heartLit = useGalaxyStore((s) => s.heartLit)
  const pureMode = useGestureStore((s) => s.pureMode)
  const [open, setOpen] = useState(false)

  if (phase !== 'explore' || pureMode) return null

  const isLit = (star: HeroStar) =>
    star.kind === 'memory'
      ? openedMemories.includes(star.id)
      : star.kind === 'whisper'
        ? litWhispers.includes(star.id)
        : heartLit
  const found = COUNTED_SPOTS.filter((spot) => discovered.includes(spot.id)).length
  const lit = HERO_STARS.filter(isLit).length

  return (
    <div className="absolute left-5 top-5 z-40">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full px-4 py-2 text-xs tracking-[0.22em] text-[#E8D5B7] glass-luxe-soft transition-colors duration-500 hover:border-[#E8D5B7]/40 cursor-pointer"
      >
        {isGalaxyMode ? (
          <>
            <span className="text-[10px]">✦</span>
            <span>
              已点亮星辰 {lit} / {TOTAL_HERO_STARS}
            </span>
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.25} />
            <span>
              已发现的小惊喜 {found} / {TOTAL_SURPRISES}
            </span>
          </>
        )}
      </button>

      {open && (
        <div className="mt-3 max-h-[70vh] w-[min(86vw,340px)] overflow-y-auto rounded-2xl p-4 glass-luxe animate-rise-in thin-scroll">
          {isGalaxyMode ? (
            <>
              <div className="mb-3 flex items-center gap-2 text-[10px] tracking-[0.35em] text-[#E8D5B7]/55">
                <span>星河星辰</span>
                <span className="h-px flex-1 bg-white/10" />
                <span>点击条目可飞镜前往</span>
              </div>
              <ul className="space-y-0.5">
                {HERO_STARS.map((star) => {
                  const starLit = isLit(star)
                  const Icon = star.icon
                  return (
                    <li key={star.id}>
                      <button
                        type="button"
                        onClick={() => {
                          flyTo(star.id, star.camera.position, star.camera.lookAt)
                          setOpen(false)
                        }}
                        className="flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-300 hover:bg-white/8 cursor-pointer"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                          {starLit ? (
                            <Check className="h-3.5 w-3.5 text-[#E8D5B7]" strokeWidth={1.25} />
                          ) : (
                            <Icon className="h-3.5 w-3.5 text-white/35" strokeWidth={1.25} />
                          )}
                        </span>
                        <span>
                          <span className={`block text-xs tracking-[0.14em] sm:text-[13px] ${starLit ? 'text-[#E8D5B7]' : 'text-white/75'}`}>
                            {starLit ? star.label.replace(/^✦\s*/, '') : '还没点亮的星辰'}
                          </span>
                          <span className="block text-[11px] leading-5 text-white/40">
                            {starLit ? '已点亮' : star.hint}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <>
              <div className="mb-3 flex items-center gap-2 text-[10px] tracking-[0.35em] text-[#E8D5B7]/55">
                <span>小家探索清单</span>
                <span className="h-px flex-1 bg-white/10" />
                <span>点击条目可飞镜前往</span>
              </div>
              <ul className="space-y-0.5">
                {COUNTED_SPOTS.map((spot) => {
                  const isFound = discovered.includes(spot.id)
                  const Icon = spot.icon
                  return (
                    <li key={spot.id}>
                      <button
                        type="button"
                        onClick={() => {
                          flyTo(spot.id, spot.camera.position, spot.camera.lookAt)
                          setOpen(false)
                        }}
                        className="flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-300 hover:bg-white/8 cursor-pointer"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                          {isFound ? (
                            <Check className="h-3.5 w-3.5 text-[#E8D5B7]" strokeWidth={1.25} />
                          ) : (
                            <Icon className="h-3.5 w-3.5 text-white/35" strokeWidth={1.25} />
                          )}
                        </span>
                        <span>
                          <span className={`block text-xs tracking-[0.14em] sm:text-[13px] ${isFound ? 'text-[#E8D5B7]' : 'text-white/75'}`}>
                            {isFound ? spot.name : '还没发现的小惊喜'}
                          </span>
                          <span className="block text-[11px] leading-5 text-white/40">
                            {isFound ? `${spot.zone} · 已发现` : spot.hint}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {collected.length > 0 && (
            <div className="mt-3 border-t border-white/10 pt-3">
              <div className="mb-2 flex items-center gap-2 text-[10px] tracking-[0.35em] text-[#E8D5B7]/55">
                <Ticket className="h-3.5 w-3.5" strokeWidth={1.25} />
                <span>我的券包</span>
              </div>
              <ul className="space-y-1">
                {collected.map((id) => {
                  const coupon = [...coupleConfig.coupons, ...coupleConfig.giftCoupons].find((c) => c.id === id)
                  if (!coupon) return null
                  return (
                    <li key={id} className="px-2.5 text-xs tracking-[0.14em] text-[#f4efe6]/80">
                      <button type="button" className="cursor-pointer py-1 hover:text-[#e8d5b7]" onClick={() => {
                        useInteractionStore.getState().openModal({type: 'coupon', couponId: id})
                        setOpen(false)
                      }}>{coupon.title}</button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
