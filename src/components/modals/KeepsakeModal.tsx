import { useMemo } from 'react'
import { keepsakes } from '../../data/spots'
import { getStudioPainting } from '../../scene/zones/bedroomArt'
import { ModalShell, ModalTag } from './ModalShell'
import { CouponModal } from './SurpriseModals'

function Painting() {
  const src = useMemo(() => (getStudioPainting().image as HTMLCanvasElement).toDataURL('image/png'), [])
  return <div className="flex flex-col items-center gap-3">
    <img src={src} alt="雪中的小屋，窗里亮着暖灯，屋顶上方有两颗星星" className="max-h-[54dvh] border-[6px] border-[#f4e9cf] shadow-xl" />
    <a href={src} download="圣诞夜的家.png" className="text-xs tracking-widest text-[#e8d5b7] underline underline-offset-4">收下这幅画</a>
  </div>
}

export function KeepsakeModal({ id }: {id: string}) {
  if (!Object.hasOwn(keepsakes, id)) return <CouponModal couponId={id} />
  const { name, zone, message, icon: Icon } = keepsakes[id as keyof typeof keepsakes]
  return <ModalShell className="max-w-md max-h-[90dvh] overflow-y-auto thin-scroll">
    <ModalTag>{zone} · {name}</ModalTag>
    {id === 'studio' ? <><Painting /><p className="mt-5 text-center text-sm leading-7">{message}</p></> :
      <div className="paper rounded-lg px-7 py-8 text-center handwriting">
        <Icon className="mx-auto mb-4 h-7 w-7 text-[#93744b]" strokeWidth={1.3} />
        <h2 className="text-2xl">{id === 'master' ? '2019 · 12 · 25' : name}</h2>
        <p className="mt-4 text-[16px] leading-8">{message}</p>
      </div>}
  </ModalShell>
}
