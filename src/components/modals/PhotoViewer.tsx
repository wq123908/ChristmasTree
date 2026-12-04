import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCw, Upload } from 'lucide-react'
import { futureMemory, memories } from '../../data/memories'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { getMemoryImageSrc } from '../../textures/memoryTextures'
import { ModalButton, ModalShell, ModalTag } from './ModalShell'

const list = [...memories, futureMemory]

/** 沉浸式拍立得预览：支持 3D 翻转看背面悄悄话、左右切换，以及给留白相框挂上本地照片 */
export function PhotoViewer({ index }: { index: number }) {
  const [current, setCurrent] = useState(() => Math.min(Math.max(index, 0), list.length - 1))
  const [flipped, setFlipped] = useState(false)
  const futurePhoto = useAmbienceStore((s) => s.futurePhoto)
  const setFuturePhoto = useAmbienceStore((s) => s.setFuturePhoto)

  const memory = list[current]
  const isFuture = memory.id === 'future'
  const src = isFuture && futurePhoto ? futurePhoto : getMemoryImageSrc(memory)

  const go = (dir: number) => setCurrent((c) => (c + dir + list.length) % list.length)

  useEffect(() => {
    setFlipped(false)
  }, [current])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === ' ') {
        e.preventDefault()
        setFlipped((f) => !f)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFuturePhoto(URL.createObjectURL(file))
  }

  return (
    <ModalShell className="max-w-xl">
      <ModalTag>
        回忆拍立得 · {current + 1} / {list.length}
      </ModalTag>

      <div className="flip-perspective mx-auto w-[min(70vw,360px)]">
        <div
          data-flip-card
          onClick={() => setFlipped((f) => !f)}
          className={`flip-card relative aspect-[4/5] cursor-pointer ${flipped ? 'is-flipped' : ''}`}
        >
          {/* 正面：相片 */}
          <div className="flip-face absolute inset-0 flex flex-col rounded-sm bg-[#fbf8f1] p-3 pb-4 shadow-2xl">
            <div className="relative flex-1 overflow-hidden bg-[#e6dfd1]">
              <img src={src} alt={memory.title} className="h-full w-full object-cover" />
            </div>
            <div className="mt-3 text-center handwriting text-[#3f342b]">
              <div className="text-lg">{memory.title}</div>
              <div className="text-[10px] tracking-[0.35em] opacity-60">{memory.date}</div>
            </div>
          </div>
          {/* 背面：手写悄悄话 */}
          <div className="flip-face flip-back absolute inset-0 flex flex-col items-center justify-center rounded-sm px-8 text-center handwriting paper">
            <p className="text-xl leading-9">{memory.backNote}</p>
            <p className="mt-7 text-[10px] tracking-[0.35em] opacity-55">
              — {memory.date} · {memory.title} —
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-center gap-3">
        <ModalButton onClick={() => go(-1)}>
          <span data-photo-nav="prev" className="hidden" />
          <span className="flex items-center gap-2">
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.25} />
            上一张
          </span>
        </ModalButton>
        <ModalButton onClick={() => setFlipped((f) => !f)}>
          <span className="flex items-center gap-2">
            <RotateCw className="h-3.5 w-3.5" strokeWidth={1.25} />
            {flipped ? '看正面' : '翻转看背面'}
          </span>
        </ModalButton>
        <ModalButton onClick={() => go(1)}>
          <span data-photo-nav="next" className="hidden" />
          <span className="flex items-center gap-2">
            下一张
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.25} />
          </span>
        </ModalButton>
      </div>

      {isFuture && (
        <div className="mt-5 flex flex-col items-center gap-2.5">
          <label className="flex items-center gap-2 rounded-full px-6 py-2 text-xs tracking-[0.3em] text-[#E8D5B7] glass-luxe-soft transition-all duration-500 hover:border-[#E8D5B7]/45 hover:bg-[#E8D5B7]/10 cursor-pointer">
            <Upload className="h-3.5 w-3.5" strokeWidth={1.25} />
            选择一张照片挂上墙
            <input type="file" accept="image/*" onChange={onUpload} className="hidden" />
          </label>
          <p className="text-[10px] tracking-[0.3em] text-white/35">照片只保存在你的浏览器里，不会上传</p>
        </div>
      )}
    </ModalShell>
  )
}
