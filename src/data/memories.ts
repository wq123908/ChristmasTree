/**
 * 回忆照片数据（照片墙相框 + 树上拍立得共用）。
 *
 * 如何替换成你们的真实照片：
 * 1. 把照片放到 `public/photos/` 目录下，例如 `public/photos/seaside.jpg`；
 * 2. 把对应条目的 `photo` 改成 `'/photos/seaside.jpg'`（以 `/` 开头的绝对路径）；
 * 3. `title` / `date` / `backNote` 分别是相片标题、日期与相片背面的手写悄悄话。
 * 留 `photo: null` 时会使用程序化生成的占位插画，方便先看效果。
 */
export type Memory = {
  id: string
  /** 相片标题 */
  title: string
  /** 日期文案，如 2025.08 */
  date: string
  /** 真实照片路径（public/photos/…），null 为占位插画 */
  photo: string | null
  /** 占位插画主题序号（0~5） */
  placeholder: number
  /** 相片背面的手写悄悄话 */
  backNote: string
  /** 悬挂位置：照片墙 / 圣诞树 */
  place: 'wall' | 'tree'
}

export const memories: Memory[] = [
  {
    id: 'seaside',
    title: '海边日落',
    date: '2025.08',
    photo: null,
    placeholder: 0,
    backNote: '那天风很大，你把外套披在我肩上，说不冷就好。',
    place: 'wall',
  },
  {
    id: 'coffee',
    title: '午后咖啡',
    date: '2025.09',
    photo: null,
    placeholder: 1,
    backNote: '你记得吗？我们在窗边坐了一整个下午。',
    place: 'wall',
  },
  {
    id: 'snow',
    title: '初雪',
    date: '2025.12',
    photo: null,
    placeholder: 2,
    backNote: '第一场雪，你兴奋得像个小孩。',
    place: 'wall',
  },
  {
    id: 'candle',
    title: '烛光晚餐',
    date: '2026.02',
    photo: null,
    placeholder: 3,
    backNote: '那天你睡着时睫毛在微微抖动。',
    place: 'wall',
  },
  {
    id: 'forest',
    title: '森林徒步',
    date: '2026.05',
    photo: null,
    placeholder: 4,
    backNote: '走不动的时候，你一直牵着我。',
    place: 'wall',
  },
  {
    id: 'galaxy',
    title: '一起看星河',
    date: '2026.08',
    photo: null,
    placeholder: 5,
    backNote: '你说以后每年都要一起看一次星星。',
    place: 'wall',
  },
  {
    id: 'polaroid-1',
    title: '偷拍的你',
    date: '2025.10',
    photo: null,
    placeholder: 3,
    backNote: '这张是趁你不注意拍的，我很喜欢。',
    place: 'tree',
  },
  {
    id: 'polaroid-2',
    title: '我们的第一张合照',
    date: '2025.12',
    photo: null,
    placeholder: 0,
    backNote: '两个人都笑得很傻。',
    place: 'tree',
  },
  {
    id: 'polaroid-3',
    title: '周末的早晨',
    date: '2026.03',
    photo: null,
    placeholder: 1,
    backNote: '阳光和你，都刚刚好。',
    place: 'tree',
  },
  {
    id: 'polaroid-4',
    title: '回家的路上',
    date: '2026.06',
    photo: null,
    placeholder: 5,
    backNote: '路灯把我们的影子拉得很长很长。',
    place: 'tree',
  },
  {
    id: 'polaroid-5',
    title: '纪念日快乐',
    date: '2026.12',
    photo: null,
    placeholder: 2,
    backNote: '今年也请多指教。',
    place: 'tree',
  },
]

/** 留白未来相框：留给下一个纪念日，可在预览里直接选一张本地照片挂上墙 */
export const futureMemory: Memory = {
  id: 'future',
  title: '留给下一个纪念日',
  date: '2027.12',
  photo: null,
  placeholder: 6,
  backNote: '这里留给我们的下一张合照。',
  place: 'wall',
}

export const wallMemories = memories.filter((m) => m.place === 'wall')
export const treeMemories = memories.filter((m) => m.place === 'tree')
