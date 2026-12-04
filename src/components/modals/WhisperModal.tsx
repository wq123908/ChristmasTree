import { useEffect, useState } from 'react'
import { WHISPER_STARS } from '../../data/galaxyStars'
import { ModalShell, ModalTag } from './ModalShell'

/** 密语星辰：点开后在一片玻璃轻雾里缓缓浮现藏在星星里的悄悄话 */
export function WhisperModal({ starId }: { starId: string }) {
  const star = WHISPER_STARS.find((s) => s.id === starId)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), 300)
    return () => window.clearTimeout(timer)
  }, [])

  if (!star) return null
  return (
    <ModalShell className="max-w-md">
      <ModalTag>密语星辰</ModalTag>
      <div className={`px-2 py-9 text-center transition-all duration-1000 ${shown ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>
        <p className="handwriting text-xl leading-10 text-[#FFF8EC]">“{star.whisper}”</p>
      </div>
      <p className="text-center text-[10px] tracking-[0.4em] text-[#E8D5B7]/50">这颗星已为你常亮</p>
    </ModalShell>
  )
}
