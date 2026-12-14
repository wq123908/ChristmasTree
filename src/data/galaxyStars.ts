import { Camera, Heart, Sparkles, type LucideIcon } from 'lucide-react'
import { wallMemories } from './memories'

export type HeroStarKind = 'memory' | 'whisper' | 'heart'

export type HeroStar = {
  id: string
  kind: HeroStarKind
  /** 星河中的世界坐标（沿双螺旋丝带分布） */
  position: [number, number, number]
  /** 靠近时浮现的无框衬线小字 */
  label: string
  /** 探索清单里的温柔线索 */
  hint: string
  /** 回忆主星：对应 memories.ts 里的 id */
  memoryId?: string
  /** 密语星辰：藏在星星里的悄悄话 */
  whisper?: string
  /** 点击后飞镜靠近的机位 */
  camera: { position: [number, number, number]; lookAt: [number, number, number] }
  icon: LucideIcon
}

/** 主星环：绕玩家一圈，半径落在 3.2m ~ 4.2m */
export const GALAXY_RIBBON = { turns: 1, radius: 3.7, radiusWave: 0.5, height: 1.75, heightWave: 0.7, centerZ: 0 }

function ringSlot(index: number, total: number, radius: number, y: number, phase = 0.4): [number, number, number] {
  const theta = phase + (index / total) * Math.PI * 2
  return [Math.cos(theta) * radius, y, Math.sin(theta) * radius]
}

function lookFromCenter(position: [number, number, number]) {
  return {
    position: [position[0] * 0.22, 1.58, position[2] * 0.22] as [number, number, number],
    lookAt: position,
  }
}

/** 6 颗香槟金回忆主星：与照片墙的 6 段回忆一一对应 */
const memoryRadii = [3.25, 3.85, 4.15, 3.4, 4.05, 3.6]
const memoryHeights = [1.35, 2.25, 1.65, 2.6, 1.2, 2.05]
const memoryStars: HeroStar[] = wallMemories.map((memory, i) => {
  const position = ringSlot(i, wallMemories.length, memoryRadii[i] ?? 3.7, memoryHeights[i] ?? 1.7, 0.35)
  return {
    id: `memory-${memory.id}`,
    kind: 'memory',
    position,
    label: `✦ ${memory.date} · ${memory.title}`,
    hint: '星河里有一颗藏着回忆的香槟金星辰…',
    memoryId: memory.id,
    camera: lookFromCenter(position),
    icon: Camera,
  }
})

/** 4 颗玫瑰粉密语星辰：点亮后常亮，并与星座之心拉起金色星轨 */
const whisperStars: HeroStar[] = [
  {
    id: 'whisper-1',
    kind: 'whisper',
    position: ringSlot(0, 4, 3.9, 2.45, 0.9),
    label: '✦ 密语星辰',
    hint: '一颗玫瑰色的星星里好像藏着悄悄话…',
    whisper: '我想和你一起过很多个圣诞节，也想和你一起过中间那些普通的星期三。',
    camera: lookFromCenter(ringSlot(0, 4, 3.9, 2.45, 0.9)),
    icon: Sparkles,
  },
  {
    id: 'whisper-2',
    kind: 'whisper',
    position: ringSlot(1, 4, 4.15, 1.45, 0.9),
    label: '✦ 密语星辰',
    hint: '玫瑰色的星光在轻轻呼吸…',
    whisper: '有一天我们挑沙发的时候，记得提醒我，要挑一张两个人都能躺下的。',
    camera: lookFromCenter(ringSlot(1, 4, 4.15, 1.45, 0.9)),
    icon: Sparkles,
  },
  {
    id: 'whisper-3',
    kind: 'whisper',
    position: ringSlot(2, 4, 3.35, 1.15, 0.9),
    label: '✦ 密语星辰',
    hint: '有一颗星星离地板很近，像在等谁弯腰…',
    whisper: '这座桥的另一头，有人在等你。是我。',
    camera: lookFromCenter(ringSlot(2, 4, 3.35, 1.15, 0.9)),
    icon: Sparkles,
  },
  {
    id: 'whisper-4',
    kind: 'whisper',
    position: ringSlot(3, 4, 4.05, 2.15, 0.9),
    label: '✦ 密语星辰',
    hint: '最远的那颗玫瑰星还没被点亮…',
    whisper: '以后每一个纪念日，我都想和你一起数星星。',
    camera: lookFromCenter(ringSlot(3, 4, 4.05, 2.15, 0.9)),
    icon: Sparkles,
  },
]

/** 极光白 · 星座之心：位于星河中央偏上方 */
const heartStar: HeroStar = {
  id: 'heart',
  kind: 'heart',
  position: [0.2, 2.7, -0.7],
  label: '✦ 星座之心',
  hint: '读完四颗玫瑰星的悄悄话，或轻点这颗星，看一场流星雨。',
  camera: { position: [0.05, 1.58, 0.85], lookAt: [0.2, 2.7, -0.7] },
  icon: Heart,
}

export const HERO_STARS: HeroStar[] = [...memoryStars, ...whisperStars, heartStar]
export const WHISPER_STARS = whisperStars
export const HEART_STAR = heartStar
export const TOTAL_HERO_STARS = HERO_STARS.length

/** 星座之心点亮时，各主星在「立体爱心星座」上的落点 */
export const HEART_CENTER: [number, number, number] = [0, 2.05, -0.2]
export function heartPoint(index: number, total: number, aspect = 16 / 9): [number, number, number] {
  const u = (index / total) * Math.PI * 2
  const x = 16 * Math.sin(u) ** 3
  const y = 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)
  // 窄窗口按宽度等比收拢轮廓，给星芒留边。
  const scale = Math.min(1, aspect * 0.95)
  return [x * 0.095 * scale, HEART_CENTER[1] + y * 0.085 * scale, HEART_CENTER[2] + 0.28 * Math.sin(u * 2) * scale]
}
