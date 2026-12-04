import { HERO_STARS, type HeroStar } from './galaxyStars'
import {
  CandyCane,
  Camera,
  Coffee,
  Disc3,
  Flame,
  Frame,
  Gift,
  Images,
  LampDesk,
  Mail,
  MailOpen,
  Moon,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

export type SpotMeta = {
  id: string
  /** 胶囊上显示的名称 */
  name: string
  /** 极细线条图标（lucide-react） */
  icon: LucideIcon
  /** 所属区域（探索清单里分组用） */
  zone: string
  /** 探索清单里给出的温柔线索 */
  hint: string
  /** 悬停/聚焦时展开的操作动词 */
  action: string
  /** 是否计入「12 个小惊喜」 */
  counted: boolean
  /** 提示锚点（世界坐标）：萤火光点与胶囊都挂在这里 */
  position: [number, number, number]
  /** 探索清单「一键飞镜」用的机位 */
  camera: { position: [number, number, number]; lookAt: [number, number, number] }
  /** 悬停时暖金光晕的半径（米） */
  glow?: number
  /** 胶囊相对锚点的上浮高度（米） */
  lift?: number
  /** 极简无框小字（星河主星用） */
  plain?: boolean
  /** 仅在星河展开后显示 */
  hero?: boolean
}

/** 统一可交互点注册表：坐标、名称、图标、区域、线索与飞镜机位都在这里维护 */
export const SPOTS = {
  entryNote: {
    id: 'entryNote',
    name: '入家小纸条',
    icon: Mail,
    zone: '玄关',
    hint: '玄关小桌上好像压着一张纸条…',
    action: '打开',
    counted: true,
    position: [-1.18, 0.92, 3.24],
    camera: { position: [-0.8, 1.5, 1.9], lookAt: [-1.25, 0.88, 3.25] },
    glow: 0.22,
    lift: 0.16,
  },
  treeStar: {
    id: 'treeStar',
    name: '圣诞树 · 触碰化作星河',
    icon: Sparkles,
    zone: '圣诞树',
    hint: '树顶的星星在轻轻发光…',
    action: '触碰',
    counted: false,
    position: [0, 2.75, -0.9],
    camera: { position: [0.2, 1.7, 1.3], lookAt: [0, 2.45, -0.9] },
    glow: 0.45,
    lift: 0.28,
  },
  treePolaroid: {
    id: 'treePolaroid',
    name: '树上拍立得',
    icon: Camera,
    zone: '圣诞树',
    hint: '树枝间夹着几张小小的拍立得…',
    action: '摘下',
    counted: true,
    position: [0.4, 0.74, -0.1],
    camera: { position: [0.8, 1.25, 0.95], lookAt: [0.35, 0.75, -0.2] },
    glow: 0.2,
    lift: 0.14,
  },
  giftBox: {
    id: 'giftBox',
    name: '树下礼盒',
    icon: Gift,
    zone: '圣诞树',
    hint: '树下有一个系着丝带的礼盒…',
    action: '打开',
    counted: true,
    position: [0.62, 0.32, -0.35],
    camera: { position: [1.0, 1.1, 0.9], lookAt: [0.62, 0.2, -0.35] },
    glow: 0.3,
    lift: 0.22,
  },
  photoWall: {
    id: 'photoWall',
    name: '回忆照片墙',
    icon: Images,
    zone: '照片墙',
    hint: '左边的墙上挂满了会发光的回忆…',
    action: '打开',
    counted: true,
    position: [-3.9, 1.78, 0.1],
    camera: { position: [-1.0, 1.55, 0.3], lookAt: [-4, 1.6, 0.15] },
    glow: 0.6,
    lift: 0.3,
  },
  futureFrame: {
    id: 'futureFrame',
    name: '留白未来相框',
    icon: Frame,
    zone: '照片墙',
    hint: '有一只相框还空着，像是在等谁…',
    action: '挂上照片',
    counted: true,
    position: [-3.9, 1.22, 0.14],
    camera: { position: [-2.6, 1.35, 0.3], lookAt: [-4, 1.22, 0.14] },
    glow: 0.32,
    lift: 0.22,
  },
  cocoa: {
    id: 'cocoa',
    name: '热可可',
    icon: Coffee,
    zone: '壁炉沙发',
    hint: '壁炉边似乎有温暖的香气…',
    action: '打开',
    counted: true,
    position: [2.9, 0.64, -0.2],
    camera: { position: [3.0, 1.35, 1.25], lookAt: [2.9, 0.5, -0.2] },
    glow: 0.22,
    lift: 0.26,
  },
  record: {
    id: 'record',
    name: '黑胶唱片机',
    icon: Disc3,
    zone: '壁炉沙发',
    hint: '沙发旁有一台会转的黑胶唱片机…',
    action: '播放 / 切歌',
    counted: true,
    position: [1.9, 0.8, 1.15],
    camera: { position: [2.6, 1.35, 2.2], lookAt: [1.88, 0.65, 1.15] },
    glow: 0.3,
    lift: 0.22,
  },
  stocking: {
    id: 'stocking',
    name: '圣诞袜',
    icon: CandyCane,
    zone: '壁炉沙发',
    hint: '壁炉架上挂着一只鼓鼓的圣诞袜…',
    action: '摇一摇',
    counted: true,
    position: [3.44, 0.98, -0.6],
    camera: { position: [2.95, 1.25, -1.55], lookAt: [3.45, 0.95, -0.6] },
    glow: 0.28,
    lift: 0.2,
  },
  envelope: {
    id: 'envelope',
    name: '周年告白信',
    icon: MailOpen,
    zone: '窗边书桌',
    hint: '书桌上有一封盖着火漆印的信…',
    action: '拆开',
    counted: true,
    position: [-2.48, 0.84, -3.1],
    camera: { position: [-2.1, 1.35, -2.15], lookAt: [-2.6, 0.78, -3.1] },
    glow: 0.2,
    lift: 0.2,
  },
  lamp: {
    id: 'lamp',
    name: '台灯',
    icon: LampDesk,
    zone: '窗边书桌',
    hint: '书桌的台灯好像可以换一种光…',
    action: '切换灯光',
    counted: true,
    position: [-3.38, 1.24, -3.2],
    camera: { position: [-2.2, 1.4, -2.1], lookAt: [-3.38, 1.05, -3.2] },
    glow: 0.26,
    lift: 0.22,
  },
  candle: {
    id: 'candle',
    name: '香薰蜡烛',
    icon: Flame,
    zone: '窗边书桌',
    hint: '桌角有一支香薰蜡烛…',
    action: '点燃 / 吹灭',
    counted: true,
    position: [-3.02, 0.92, -3.3],
    camera: { position: [-2.3, 1.3, -2.2], lookAt: [-3.02, 0.82, -3.3] },
    glow: 0.18,
    lift: 0.2,
  },
  window: {
    id: 'window',
    name: '雪景窗台 · 许愿流星',
    icon: Moon,
    zone: '雪景窗台',
    hint: '落地窗外是夜空，也许可以许个愿…',
    action: '许愿',
    counted: true,
    position: [2.0, 1.62, -3.42],
    camera: { position: [1.2, 1.5, -1.5], lookAt: [2.3, 1.25, -3.5] },
    glow: 0.7,
    lift: 0.3,
  },
} satisfies Record<string, SpotMeta>

const heroSpot = (star: HeroStar): SpotMeta => ({
  id: star.id,
  name: star.label,
  icon: star.icon,
  zone: '星河',
  hint: star.hint,
  action: star.kind === 'memory' ? '打开回忆' : star.kind === 'whisper' ? '点亮' : '点亮星座',
  counted: false,
  position: star.position,
  camera: star.camera,
  glow: 0.34,
  lift: 0.24,
  plain: true,
  hero: true,
})

/** 星河主星的交互点：与 HERO_STARS 一一对应 */
export const HERO_SPOTS: Record<string, SpotMeta> = Object.fromEntries(HERO_STARS.map((star) => [star.id, heroSpot(star)]))

export const SPOT_LIST: SpotMeta[] = [...Object.values(SPOTS), ...Object.values(HERO_SPOTS)]
export const COUNTED_SPOTS: SpotMeta[] = SPOT_LIST.filter((s) => s.counted)
export const TOTAL_SURPRISES = COUNTED_SPOTS.length
