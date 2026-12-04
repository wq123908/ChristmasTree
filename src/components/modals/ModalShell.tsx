import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useInteractionStore } from '../../store/useInteractionStore'

type ModalShellProps = {
  children: ReactNode
  className?: string
  /** 自定义关闭行为（默认关闭当前弹窗） */
  onClose?: () => void
}

/** 统一的电影级弹窗外壳：高透明度背景模糊 + 极细发光边框；ESC 或点击遮罩关闭 */
export function ModalShell({ children, className = 'max-w-lg', onClose }: ModalShellProps) {
  const closeModal = useInteractionStore((s) => s.closeModal)
  const close = onClose ?? closeModal

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-[#04050c]/55 backdrop-blur-sm animate-fade-in" onClick={close} />
      <div className={`relative z-10 w-full ${className} rounded-2xl px-7 py-7 sm:px-9 sm:py-8 text-[#f4efe6] glass-luxe animate-rise-in`}>
        <button
          type="button"
          onClick={close}
          aria-label="关闭"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full text-white/45 transition hover:bg-white/8 hover:text-[#E8D5B7] cursor-pointer"
        >
          <X className="h-4 w-4" strokeWidth={1.25} />
        </button>
        {children}
      </div>
    </div>
  )
}

/** 弹窗标题下的小标签 */
export function ModalTag({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3 text-[10px] uppercase tracking-[0.4em] text-[#E8D5B7]/60">
      <span>✦</span>
      <span>{children}</span>
    </div>
  )
}

/** 弹窗里的主要操作按钮 */
export function ModalButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full px-6 py-2 text-xs tracking-[0.3em] text-[#E8D5B7] glass-luxe-soft transition-all duration-500 hover:border-[#E8D5B7]/45 hover:bg-[#E8D5B7]/10 cursor-pointer"
    >
      {children}
    </button>
  )
}
