import { HERO_STARS, type HeroStar } from './galaxyStars'
import {
  BedDouble, CakeSlice, Paintbrush, Sparkle, Popcorn, Flower2,
  Tv, AirVent, Monitor, LampCeiling, Armchair,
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
  /** 是否计入「小惊喜」 */
  counted: boolean
  /** 提示锚点（世界坐标）：萤火光点与胶囊都挂在这里 */
  position: [number, number, number]
  /** 探索清单「一键飞镜」用的机位 */
  camera: { position: [number, number, number]; lookAt: [number, number, number] }
  /** 悬停时暖金光晕的半径（米） */
  glow?: number
  hoverOnly?: boolean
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
    zone: '家庭影院',
    hint: '沙发前有两杯冒着热气的可可。',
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
    zone: '家庭影院',
    hint: '沙发旁有一台会转的黑胶唱片机…',
    action: '播放 / 切歌',
    counted: true,
    position: [1.9, 0.8, 1.15],
    camera: { position: [2.6, 1.35, 2.2], lookAt: [1.88, 0.65, 1.15] },
    glow: 0.3,
    lift: 0.22,
  },
  floorLamp: {
    id: 'floorLamp',
    name: '沙发旁的双子灯',
    icon: LampDesk,
    zone: '家庭影院',
    hint: '沙发旁的两盏小月亮可以一起亮起来。',
    action: '开关落地灯',
    counted: false,
    position: [1.77, 1.54, -1.86],
    camera: { position: [2.94, 1.54, -2.65], lookAt: [1.77, 1.42, -1.86] },
    hoverOnly: true,
    lift: 0.32,
  },
  tv: {
    id: 'tv',
    name: '客厅大屏',
    icon: Tv,
    zone: '家庭影院',
    hint: '沙发对面的风景，是放给两个人看的。',
    action: '开关电视',
    counted: true,
    position: [3.82, 1.36, 0.19],
    camera: { position: [0.92, 1.58, 0.35], lookAt: [3.838, 1.46, 0.19] },
    lift: -0.5,
    hoverOnly: true,
  },
  gamingSeat: {
    id: 'gamingSeat',
    name: '双人电竞椅',
    icon: Armchair,
    zone: '双人电竞房',
    hint: '点左边或右边的椅子，靠近看看键盘上的小字。',
    action: '看看桌面',
    counted: false,
    position: [-8.02, 0.87, 0.44],
    camera: { position: [-6.56, 1.65, 2.89], lookAt: [-8.02, 0.87, 0.44] },
    hoverOnly: true,
    lift: 0.2,
  },
  pc: {
    id: 'pc',
    name: '双人电脑',
    icon: Monitor,
    zone: '双人电竞房',
    hint: '点一下屏幕，两台电脑会一起亮起来。',
    action: '开关双机',
    counted: false,
    position: [-7.4, 1.24, -0.886],
    camera: { position: [-6.56, 1.65, 2.89], lookAt: [-6.56, 1.34, -0.8] },
    hoverOnly: true,
    lift: 0.28,
  },
  bedside: {
    id: 'bedside',
    name: '床头灯',
    icon: LampCeiling,
    zone: '主卧',
    hint: '床两侧的小灯可以一起开关。',
    action: '开关床头灯',
    counted: false,
    position: [-5.08, 1.72, -6.94],
    camera: { position: [-4.94, 1.54, -5.27], lookAt: [-5.08, 1.57, -6.94] },
    hoverOnly: true,
    lift: 0.31,
  },
  ac: {
    id: 'ac',
    name: '电竞房空调',
    icon: AirVent,
    zone: '双人电竞房',
    hint: '双人桌的上方有一台智能空调。',
    action: '开关空调',
    counted: false,
    position: [-6.56, 2.69, -1.12],
    camera: { position: [-6.56, 1.58, 2.2], lookAt: [-6.56, 2.69, -1.12] },
    hoverOnly: true,
  },
  envelope: {
    id: 'envelope',
    name: '周年告白信',
    icon: MailOpen,
    zone: '窗边书桌',
    hint: '书桌上有一封盖着火漆印的信…',
    action: '拆开',
    counted: true,
    position: [-2.48, 0.84, -5.1],
    camera: { position: [-2.1, 1.35, -4.15], lookAt: [-2.6, 0.78, -5.1] },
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
    position: [-3.38, 1.24, -5.2],
    camera: { position: [-2.2, 1.4, -4.1], lookAt: [-3.38, 1.05, -5.2] },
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
    position: [-3.02, 0.92, -5.3],
    camera: { position: [-2.3, 1.3, -4.2], lookAt: [-3.02, 0.82, -5.3] },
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
    position: [2.0, 1.62, -5.42],
    camera: { position: [1.2, 1.5, -3.5], lookAt: [2.3, 1.25, -5.5] },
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

function keepsake(id: string, name: string, zone: string, icon: LucideIcon, position: SpotMeta['position'],
  from: SpotMeta['position'], hint: string, message: string): SpotMeta & { message: string } {
  return { id, name, zone, icon, position, camera: { position: from, lookAt: position }, hint, message,
    action: '打开', counted: true, lift: 0.24, glow: 0.26 }
}

export const keepsakes = {
  master: keepsake('master', '我们的门牌', '主卧', BedDouble, [-5.08,0.9,-6.91], [-5.13,1.58,-5.62],
    '主卧床头有个特别的号码。', '我想了很久，家门口该挂几号。后来发现，2019 年 12 月 25 日，我们就已经有了一个只属于两个人的地址。'),
  second: keepsake('second', '双排补给箱', '双人电竞房', Popcorn, [-6.56,0.92,-0.48], [-6.56,1.58,0.43],
    '两台电脑中间，藏了一箱好吃的。', '以后你说“再来一局”的时候，我伸手就能碰到你。最后一包薯片留给你，下一局的队友也给你留好了。'),
  studio: keepsake('studio', '圣诞夜的家', '客卧画室', Paintbrush, [7.6,1.3,-6.36], [6.86,1.58,-4.5],
    '客卧的画架上，窗子里还亮着灯。', '画里最暖的那一点，是想给你留的灯。'),
  kitchen: keepsake('kitchen', '两个人的圣诞蛋糕', '厨房', CakeSlice, [6.12,1.06,-0.68], [5.22,1.58,-0.25],
    '厨房里，有一份留给两个人的甜点。', '从 2019 年起，圣诞节就多了一个名字，叫我们的纪念日。以后每年的今天，蛋糕都切两份。你先挑。'),
  bath: keepsake('bath', '晚安香氛', '浴室', Flower2, [5.96,1.01,1.66], [5.7,1.58,2.55],
    '洗手台上有一瓶晚安的味道。', '水已经放好了，灯也可以调暗一点。今天辛苦啦，慢慢泡个澡。今晚的碗我来洗。'),
  garden: keepsake('garden', '一盏星星灯', '空中花园', Sparkle, [1.4,0.695,-6.48], [0.44,1.58,-6.96],
    '去花园坐坐，找找手边最近的星星。', '我想给你的家里，一定要有一个能一起看星星的地方。冬天冷的话，就往我这边坐一点。'),
}

export const SPOT_LIST: SpotMeta[] = [...Object.values(SPOTS), ...Object.values(keepsakes), ...Object.values(HERO_SPOTS)]
export const COUNTED_SPOTS: SpotMeta[] = SPOT_LIST.filter((s) => s.counted)
export const TOTAL_SURPRISES = COUNTED_SPOTS.length
