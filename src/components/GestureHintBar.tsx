import { useGestureStore } from '../store/useGestureStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'
import { FistIcon, PalmIcon, PinchIcon, PointIcon, PushIcon, SpreadIcon, SwipeIcon } from './icons/HandIcons'

type Hint = { label: string; Icon: (props: { className?: string }) => React.JSX.Element }

/** 底部情境化手势微提示：只显示当前状态最相关的几个动作（纯净视图下自动隐藏） */
export function GestureHintBar() {
  const gestureOn = useGestureStore((s) => s.gestureOn)
  const status = useGestureStore((s) => s.status)
  const pureMode = useGestureStore((s) => s.pureMode)
  const phase = useSceneStore((s) => s.phase)
  const isGalaxyMode = useSceneStore((s) => s.isGalaxyMode)
  const modal = useInteractionStore((s) => s.modal)

  if (!gestureOn || status !== 'ready' || pureMode) return null

  let hints: Hint[]
  if (phase === 'porch') {
    hints = [{ label: '前推手掌 · 推开木门', Icon: PushIcon }]
  } else if (modal?.type === 'photo') {
    hints = [
      { label: '挥手 · 切换回忆', Icon: SwipeIcon },
      { label: '捏合 · 翻转背面', Icon: PinchIcon },
      { label: '握拳 · 收起', Icon: FistIcon },
    ]
  } else if (isGalaxyMode) {
    hints = [
      { label: '指尖划过 · 拨动星尘', Icon: PointIcon },
      { label: '捏合主星 · 点亮回忆', Icon: PinchIcon },
      { label: '握拳 · 凝聚回树', Icon: FistIcon },
    ]
  } else {
    hints = [
      { label: '移掌 · 环顾', Icon: PalmIcon },
      { label: '指尖 · 瞄准', Icon: PointIcon },
      { label: '捏合 · 互动', Icon: PinchIcon },
      { label: '双手展开 · 星河', Icon: SpreadIcon },
    ]
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-16 z-30 flex justify-center px-4">
      <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-[11px] tracking-[0.22em] text-[#E8D5B7]/70 drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)]">
        {hints.map((hint) => (
          <span key={hint.label} className="flex items-center gap-2">
            <hint.Icon className="h-4 w-4 text-[#E8D5B7]/80" />
            {hint.label}
          </span>
        ))}
      </div>
    </div>
  )
}
