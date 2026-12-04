/** 极细线条的手势轮廓图标（自绘 SVG，替代 Emoji） */
type IconProps = { className?: string }

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.25,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

/** 张开手掌 */
export function PalmIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <rect x="7.5" y="12" width="9" height="8.5" rx="2.6" />
      <rect x="8.2" y="6.4" width="1.9" height="6" rx="0.95" />
      <rect x="10.7" y="4.8" width="1.9" height="7.6" rx="0.95" />
      <rect x="13.2" y="5.8" width="1.9" height="6.6" rx="0.95" />
      <rect x="15.6" y="8" width="1.7" height="4.4" rx="0.85" />
      <path d="M7.6 16.4 5.2 13.4" />
    </svg>
  )
}

/** 单指指向 */
export function PointIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <rect x="7.5" y="12" width="9" height="8.5" rx="2.6" />
      <rect x="8.6" y="3.8" width="2" height="8.6" rx="1" />
      <path d="M11.6 12v1.1M13.8 12v1.1M15.9 12.2v1" />
      <path d="M7.6 15.8h4.2" />
    </svg>
  )
}

/** 拇指食指捏合 */
export function PinchIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <rect x="8" y="12.5" width="9" height="8" rx="2.6" />
      <circle cx="6.2" cy="7.4" r="1.5" />
      <path d="M9.2 12.6 6.9 8.9M8.2 14.6 6.4 9.2" />
      <rect x="11.2" y="6.4" width="1.8" height="6.4" rx="0.9" />
      <rect x="13.6" y="7.2" width="1.8" height="5.6" rx="0.9" />
      <rect x="15.9" y="9" width="1.6" height="3.8" rx="0.8" />
    </svg>
  )
}

/** 握拳 */
export function FistIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <rect x="7" y="9.5" width="10" height="10" rx="3.2" />
      <path d="M9.3 9.5v1.6M11.7 9.5v1.6M14.1 9.5v1.6" />
      <path d="M7.2 14.6h5.4" />
    </svg>
  )
}

/** 比耶 */
export function VictoryIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <rect x="7.5" y="12.5" width="9" height="8" rx="2.6" />
      <path d="M10.4 12.6 8.8 4.8" />
      <path d="M12.4 12.6 14.6 5" />
      <path d="M14.9 12.6v1M16.4 13v1" />
      <path d="M7.6 16.2h4" />
    </svg>
  )
}

/** 双手向外展开 */
export function SpreadIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <rect x="2.6" y="11" width="5.6" height="6.4" rx="1.8" />
      <rect x="15.8" y="11" width="5.6" height="6.4" rx="1.8" />
      <path d="M4.2 11V8.2M6.4 11V7.6M17.6 11V8.2M19.8 11V7.6" />
      <path d="M9.6 14.2h4.8M11.2 12.4l-1.6 1.8 1.6 1.8M12.8 12.4l1.6 1.8-1.6 1.8" />
    </svg>
  )
}

/** 左右挥手 */
export function SwipeIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <path d="M3.5 12h17M7 9.2 4.2 12 7 14.8M17 9.2l2.8 2.8-2.8 2.8" />
      <rect x="9.4" y="15.4" width="5.2" height="5" rx="1.6" />
    </svg>
  )
}

/** 前推 */
export function PushIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <rect x="8" y="12.6" width="8.6" height="7.6" rx="2.4" />
      <path d="M9.8 12.6V9.8M12.2 12.6V9M14.6 12.6v-2.4" />
      <path d="M12.3 6.4V2.6M10.4 4.4l1.9-1.9 1.9 1.9" />
    </svg>
  )
}

/** 双手比心 */
export function HeartHandsIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden>
      <path d="M12 20.2s-6.6-4.4-6.6-9.4A3.6 3.6 0 0 1 12 8.6a3.6 3.6 0 0 1 6.6 2.2c0 5-6.6 9.4-6.6 9.4z" />
    </svg>
  )
}
