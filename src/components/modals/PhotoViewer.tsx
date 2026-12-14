import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCw, Trash2, Upload } from 'lucide-react'
import { futureMemory, memories } from '../../data/memories'
import { useAmbienceStore } from '../../store/useAmbienceStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { changeFramePhoto, useFrameStatus } from '../../systems/framePhoto'
import { getMemoryImageSrc } from '../../textures/memoryTextures'
import { ModalButton, ModalShell, ModalTag } from './ModalShell'

const list = [...memories, futureMemory]

/** 沉浸式拍立得预览：支持 3D 翻转看背面悄悄话、左右切换，以及给留白相框挂上本地照片 */
export function PhotoViewer({ index }: { index: number }) {
  const current = Math.min(Math.max(index, 0), list.length - 1)
  const go = useInteractionStore((s) => s.stepPhoto)
  const [flipped, setFlipped] = useState(false)
  const futurePhoto = useAmbienceStore((s) => s.futurePhoto)
  const { busy, message, saved } = useFrameStatus()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [failedImage, setFailedImage] = useState<string | null>(null)

  const memory = list[current]
  const isFuture = memory.id === 'future'
  const src = isFuture && futurePhoto ? futurePhoto : getMemoryImageSrc(memory)

  useEffect(() => {
    setFlipped(false)
    setConfirmDelete(false)
  }, [current])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        setFlipped((f) => !f)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    setConfirmDelete(false)
    setFlipped(false)
    void changeFramePhoto(file)
  }

  return (
    <ModalShell className="max-w-xl max-h-[94dvh] overflow-y-auto thin-scroll">
      <ModalTag>
        回忆拍立得 · {current + 1} / {list.length}
      </ModalTag>

      <div className="flip-perspective mx-auto w-[min(70vw,46dvh,360px)]">
        <div
          data-flip-card
          onClick={() => setFlipped((f) => !f)}
          className={`flip-card relative aspect-[4/5] cursor-pointer ${flipped ? 'is-flipped' : ''}`}
        >
          {/* 正面：相片 */}
          <div className="flip-face absolute inset-0 flex flex-col rounded-sm bg-[#fbf8f1] p-3 pb-4 shadow-2xl">
            <div className="relative flex-1 overflow-hidden bg-[#e6dfd1]">
              {failedImage === src ? (
                <p role="alert" className="grid h-full place-items-center p-4 text-center text-sm text-[#645143]">照片未能载入</p>
              ) : (
                <img src={src} alt={memory.title} onError={() => setFailedImage(src)}
                  className={isFuture ? 'h-full w-full object-contain' : 'h-full w-full object-cover'} />
              )}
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

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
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
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs tracking-[0.16em] text-[#E8D5B7]">
            {confirmDelete ? (
              <>
                <span>删除此浏览器里的相框照片？</span>
                <button type="button" className="cursor-pointer py-2 text-white/70" onClick={() => setConfirmDelete(false)}>取消</button>
                <button type="button" className="cursor-pointer py-2 text-rose-200" onClick={() => {
                  setConfirmDelete(false)
                  setFlipped(false)
                  void changeFramePhoto(null)
                }}>确认删除</button>
              </>
            ) : (
              <>
                <label className="flex cursor-pointer items-center gap-2 rounded-full px-5 py-2 glass-luxe-soft hover:bg-white/10 focus-within:ring-1 has-disabled:opacity-50">
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.25} />
                  {futurePhoto || saved ? '更换照片' : '选择一张照片挂上墙'}
                  <input type="file" accept="image/*" disabled={busy} onChange={onUpload} className="sr-only" />
                </label>
                {(futurePhoto || saved) && (
                  <button type="button" disabled={busy} onClick={() => setConfirmDelete(true)}
                    className="flex cursor-pointer items-center gap-1.5 py-2 text-white/65 hover:text-rose-200 disabled:opacity-50">
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.25} />
                    删除照片
                  </button>
                )}
              </>
            )}
          </div>
          <p role="status" className="text-center text-xs text-[#E8D5B7] empty:hidden">{busy ? '正在整理相框…' : message}</p>
          <p className="text-[11px] tracking-[0.15em] text-white/60">只保存在此浏览器，不会上传</p>
        </div>
      )}
    </ModalShell>
  )
}
