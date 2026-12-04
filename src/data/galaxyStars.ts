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

/** 星河丝带：两股螺旋绕客厅中轴流转，半径与高度随参数起伏 */
export const GALAXY_RIBBON = { turns: 1.6, radius: 2.35, radiusWave: 0.45, height: 1.55, heightWave: 0.75, centerZ: -0.25 }

/** 6 颗香槟金回忆主星：与照片墙的 6 段回忆一一对应 */
const memoryStars: HeroStar[] = wallMemories.map((memory, i) => {
  const t = [0.05, 0.22, 0.39, 0.56, 0.73, 0.9][i]
  const theta = t * Math.PI * 2 * GALAXY_RIBBON.turns
  const r = GALAXY_RIBBON.radius + GALAXY_RIBBON.radiusWave * Math.sin(t * Math.PI * 4 + 0.6)
  const y = GALAXY_RIBBON.height + GALAXY_RIBBON.heightWave * Math.sin(t * Math.PI * 3.2 + 0.4)
  const position: [number, number, number] = [r * Math.cos(theta), y, r * Math.sin(theta) * 0.95 + GALAXY_RIBBON.centerZ]
  return {
    id: `memory-${memory.id}`,
    kind: 'memory',
    position,
    label: `✦ ${memory.date} · ${memory.title}`,
    hint: '星河里有一颗藏着回忆的香槟金星辰…',
    memoryId: memory.id,
    camera: {
      position: [position[0] * 0.45, 1.6, position[2] * 0.45],
      lookAt: position,
    },
    icon: Camera,
  }
})

/** 4 颗玫瑰粉密语星辰：点亮后常亮，并与星座之心拉起金色星轨 */
const whisperStars: HeroStar[] = [
  {
    id: 'whisper-1',
    kind: 'whisper',
    position: [-0.43, 2.28, -2.75],
    label: '✦ 密语星辰',
    hint: '一颗玫瑰色的星星里好像藏着悄悄话…',
    whisper: '那天你睡着时睫毛在微微抖动，我看了很久很久。',
    camera: { position: [-0.18, 1.6, -1.27], lookAt: [-0.43, 2.28, -2.75] },
    icon: Sparkles,
  },
  {
    id: 'whisper-2',
    kind: 'whisper',
    position: [1.91, 1.28, -0.3],
    label: '✦ 密语星辰',
    hint: '玫瑰色的星光在轻轻呼吸…',
    whisper: '你随口说的那句"有你在真好"，我记到了现在。',
    camera: { position: [0.41, 1.6, -0.26], lookAt: [1.91, 1.28, -0.3] },
    icon: Sparkles,
  },
  {
    id: 'whisper-3',
    kind: 'whisper',
    position: [-0.28, 0.9, 2.11],
    label: '✦ 密语星辰',
    hint: '有一颗星星离地板很近，像在等谁弯腰…',
    whisper: '每次你回头冲我笑，我都觉得这辈子值了。',
    camera: { position: [-0.1, 1.6, 0.62], lookAt: [-0.28, 0.9, 2.11] },
    icon: Sparkles,
  },
  {
    id: 'whisper-4',
    kind: 'whisper',
    position: [-2.54, 2.0, -0.87],
    label: '✦ 密语星辰',
    hint: '最远的那颗玫瑰星还没被点亮…',
    whisper: '以后每一个纪念日，我都想和你一起数星星。',
    camera: { position: [-1.08, 1.6, -0.51], lookAt: [-2.54, 2.0, -0.87] },
    icon: Sparkles,
  },
]

/** 极光白 · 星座之心：位于星河中央偏上方 */
const heartStar: HeroStar = {
  id: 'heart',
  kind: 'heart',
  position: [0, 2.45, -0.35],
  label: '✦ 星座之心',
  hint: '星河中央那颗最亮的大星，似乎在等所有星辰点亮…',
  camera: { position: [0, 1.6, 1.4], lookAt: [0, 2.3, -0.35] },
  icon: Heart,
}

export const HERO_STARS: HeroStar[] = [...memoryStars, ...whisperStars, heartStar]
export const WHISPER_STARS = whisperStars
export const HEART_STAR = heartStar
export const TOTAL_HERO_STARS = HERO_STARS.length

/** 星座之心点亮时，各主星在「立体爱心星座」上的落点 */
export const HEART_CENTER: [number, number, number] = [0, 1.95, -0.35]
export function heartPoint(index: number, total: number): [number, number, number] {
  const u = (index / total) * Math.PI * 2
  const x = 16 * Math.sin(u) ** 3
  const y = 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)
  return [x * 0.075, HEART_CENTER[1] + y * 0.07, HEART_CENTER[2] + 0.24 * Math.sin(u * 2)]
}
