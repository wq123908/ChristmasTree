import { useEffect, useState } from 'react'
import { Check, Moon, Snowflake, Sparkles } from 'lucide-react'
import { coupleConfig } from '../../data/coupleConfig'
import { useAmbienceStore, type SkyMode } from '../../store/useAmbienceStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { ModalButton, ModalShell, ModalTag } from './ModalShell'

/** 玄关迎宾纸条 */
export function NoteModal() {
  return (
    <ModalShell className="max-w-md">
      <ModalTag>玄关 · 入家小纸条</ModalTag>
      <div className="paper rounded-xl px-7 py-8 text-center handwriting">
        {coupleConfig.welcomeNote.map((line, i) => (
          <p key={i} className={i === 0 ? 'mb-4 text-2xl' : 'text-[15px] leading-8'}>
            {line}
          </p>
        ))}
      </div>
      <p className="mt-5 text-center text-[10px] tracking-[0.35em] text-white/35">慢慢走，慢慢看 · 每间屋子都留了东西给你</p>
    </ModalShell>
  )
}

/** 热可可冒出的冬日碎碎念 */
export function CocoaModal() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * coupleConfig.cocoaLines.length))
  const lines = coupleConfig.cocoaLines
  return (
    <ModalShell className="max-w-md">
      <ModalTag>热可可 · 冬日碎碎念</ModalTag>
      <div className="paper rounded-xl px-7 py-9 text-center handwriting text-xl leading-9">“{lines[index]}”</div>
      <div className="mt-6 flex justify-center">
        <ModalButton onClick={() => setIndex((i) => (i + 1) % lines.length)}>再来一句</ModalButton>
      </div>
    </ModalShell>
  )
}

/** 树下礼盒抽出的专属兑换券 */
export function CouponModal({ couponId }: { couponId: string }) {
  const coupon = [...coupleConfig.coupons, ...coupleConfig.giftCoupons].find((c) => c.id === couponId) ?? coupleConfig.coupons[0]
  const collected = useInteractionStore((s) => s.collected)
  const collect = useInteractionStore((s) => s.collect)
  const showToast = useInteractionStore((s) => s.showToast)
  const isCollected = collected.includes(coupon.id)

  return (
    <ModalShell className="max-w-md">
      <ModalTag>专属兑换券</ModalTag>
      <div className="paper relative overflow-hidden rounded-xl px-7 py-8 text-center handwriting">
        <div className="text-[10px] tracking-[0.45em] text-[#a5844f]">ANNIVERSARY COUPON</div>
        <div className="mt-3 text-2xl">{coupon.title}</div>
        <div className="mx-auto my-5 h-px w-4/5 border-t border-dashed border-[#c2a878]/60" />
        <p className="text-[15px] leading-8">{coupon.detail}</p>
        <div className="mt-5 text-[10px] tracking-[0.35em] text-[#a5844f]">No. {coupon.id.toUpperCase()} · 永久有效</div>
      </div>
      <div className="mt-6 flex justify-center">
        {isCollected ? (
          <span className="flex items-center gap-2 px-5 py-2 text-xs tracking-[0.3em] text-[#E8D5B7]/60">
            <Check className="h-3.5 w-3.5" strokeWidth={1.25} />
            已收进券包
          </span>
        ) : (
          <ModalButton
            onClick={() => {
              collect(coupon.id)
              showToast('已收进券包')
            }}
          >
            收下这张券
          </ModalButton>
        )}
      </div>
    </ModalShell>
  )
}

/** 《周年告白长信》：火漆化开后信纸缓缓展开 */
export function LetterModal() {
  const [melted, setMelted] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setMelted(true), 500)
    return () => window.clearTimeout(timer)
  }, [])
  const { title, paragraphs } = coupleConfig.letter
  return (
    <ModalShell className="max-w-xl">
      <ModalTag>{title}</ModalTag>
      <div className="relative mx-auto mb-5 flex h-12 w-12 items-center justify-center">
        <div
          className={`absolute inset-0 rounded-full bg-[#8f1d22] shadow-[0_0_28px_rgba(143,29,34,0.6)] transition-all duration-1000 ${
            melted ? 'scale-[1.8] opacity-0 blur-md' : 'scale-100 opacity-100'
          }`}
        />
        <span className={`relative text-sm text-[#f3d9c0] transition-opacity duration-700 ${melted ? 'opacity-0' : 'opacity-100'}`}>✦</span>
      </div>
      <div
        className={`paper max-h-[50vh] overflow-y-auto rounded-xl px-7 py-8 handwriting transition-all duration-1000 thin-scroll ${
          melted ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
        }`}
      >
        {paragraphs.map((p, i) => (
          <p key={i} className="mb-4 text-[15px] leading-8 last:mb-0 last:text-right">
            {p}
          </p>
        ))}
      </div>
    </ModalShell>
  )
}

/** 雪景窗台：今年想一起做的事 + 窗外天色切换 */
export function WishModal() {
  const checked = useInteractionStore((s) => s.checkedWishes)
  const toggle = useInteractionStore((s) => s.toggleWish)
  const skyMode = useAmbienceStore((s) => s.skyMode)
  const setSkyMode = useAmbienceStore((s) => s.setSkyMode)
  const summonMeteor = useAmbienceStore((s) => s.summonMeteor)
  const showToast = useInteractionStore((s) => s.showToast)

  const modes: { id: SkyMode; label: string; icon: typeof Snowflake }[] = [
    { id: 'snow', label: '雪夜', icon: Snowflake },
    { id: 'aurora', label: '极光夜', icon: Sparkles },
    { id: 'stars', label: '繁星夜', icon: Moon },
  ]

  return (
    <ModalShell className="max-w-md max-h-[94dvh] overflow-y-auto thin-scroll">
      <ModalTag>今年想一起做的事</ModalTag>
      <ul className="space-y-1">
        {coupleConfig.wishes.map((wish, i) => {
          const done = checked.includes(i)
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => toggle(i)}
                className="flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-left text-[13px] tracking-[0.14em] text-[#f4efe6]/90 transition-colors duration-300 hover:bg-white/8 cursor-pointer"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-[0.5px] transition-colors ${
                    done ? 'border-[#E8D5B7] bg-[#E8D5B7]/20 text-[#E8D5B7]' : 'border-white/30'
                  }`}
                >
                  {done && <Check className="h-2.5 w-2.5" strokeWidth={1.25} />}
                </span>
                <span className={done ? 'text-white/35 line-through' : ''}>{wish}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="mt-5 border-t border-white/10 pt-5">
        <div className="mb-3 text-[10px] tracking-[0.4em] text-[#E8D5B7]/55">窗外天色</div>
        <div className="flex flex-wrap gap-2">
          {modes.map((mode) => {
            const Icon = mode.icon
            const active = skyMode === mode.id
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSkyMode(mode.id)}
                className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs tracking-[0.2em] transition-all duration-500 cursor-pointer ${
                  active ? 'text-[#E8D5B7] glass-luxe-soft border-[#E8D5B7]/45' : 'text-white/50 hover:text-white/80'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.25} />
                {mode.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-6 flex justify-center">
        <ModalButton
          onClick={() => {
            summonMeteor()
            showToast('流星划过夜空了，记得许愿')
          }}
        >
          再许一颗流星
        </ModalButton>
      </div>
    </ModalShell>
  )
}
