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
    title: '一起去看海',
    date: '心愿 01',
    photo: null,
    placeholder: 0,
    backNote: '等一个晴天，我们去海边看太阳慢慢落下去。',
    place: 'wall',
  },
  {
    id: 'coffee',
    title: '午后咖啡',
    date: '心愿 02',
    photo: null,
    placeholder: 1,
    backNote: '想把某个下午全都空出来，听你讲最近喜欢的事。',
    place: 'wall',
  },
  {
    id: 'snow',
    title: '圣诞初雪',
    date: '心愿 03',
    photo: null,
    placeholder: 2,
    backNote: '如果今年圣诞节没下雪，推开这扇门，窗外就有。',
    place: 'wall',
  },
  {
    id: 'candle',
    title: '一桌烛光',
    date: '心愿 04',
    photo: null,
    placeholder: 3,
    backNote: '买一束花，摆好两副碗筷，普通的晚上也值得庆祝。',
    place: 'wall',
  },
  {
    id: 'forest',
    title: '林间小路',
    date: '心愿 05',
    photo: null,
    placeholder: 4,
    backNote: '下次散步，挑一条树多一点的路吧。',
    place: 'wall',
  },
  {
    id: 'galaxy',
    title: '抬头见星河',
    date: '心愿 06',
    photo: null,
    placeholder: 5,
    backNote: '画里的这片星河，我也藏在了客厅的圣诞树里。',
    place: 'wall',
  },
  {
    id: 'polaroid-1',
    title: '留一盏灯',
    date: '心愿 07',
    photo: null,
    placeholder: 3,
    backNote: '你晚点回来也没关系，灯一直亮着。',
    place: 'tree',
  },
  {
    id: 'polaroid-2',
    title: '两张车票',
    date: '心愿 08',
    photo: null,
    placeholder: 0,
    backNote: '下一次出发，目的地由你来选。',
    place: 'tree',
  },
  {
    id: 'polaroid-3',
    title: '周末的早晨',
    date: '心愿 09',
    photo: null,
    placeholder: 1,
    backNote: '想和你一起睡到自然醒，慢慢吃一顿很晚的早饭。',
    place: 'tree',
  },
  {
    id: 'polaroid-4',
    title: '回家的路',
    date: '心愿 10',
    photo: null,
    placeholder: 5,
    backNote: '想让以后每一条回家的路，尽头都有你。',
    place: 'tree',
  },
  {
    id: 'polaroid-5',
    title: '圣诞纪念日',
    date: '2019.12.25',
    photo: null,
    placeholder: 2,
    backNote: '这一天，圣诞节成了我们的纪念日。',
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
