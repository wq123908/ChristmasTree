/**
 * 情侣专属配置：改这里即可定制标题、纪念日、门牌文案与所有惊喜内容。
 * 照片、星河密语等数据在 src/data/memories.ts 等文件中单独维护。
 */
export const coupleConfig = {
  /** 首页主标题 */
  title: '我们的小家',
  /** 副标题 */
  subtitle: '圣诞星河 · 周年纪念',
  /** 门牌上的小字 */
  doorPlate: '我们的小家 · Anniversary',
  /** 在一起的起始日期（YYYY-MM-DD，本地时区） */
  anniversaryDate: '2025-12-04',
  /** 计时器文案模板，{days} 会被替换成天数 */
  dayCounterTemplate: '我们相爱的第 {days} 天',
  /** 开场按钮文案 */
  enterButton: '推开这扇门',
  /** 推门后顶部淡出的提示 */
  welcomeLine: '欢迎回家',

  /** 玄关迎宾纸条（每行一段） */
  welcomeNote: [
    '欢迎回家，我最爱的人',
    '家里藏着 12 个小惊喜',
    '慢慢走，慢慢看',
    '试试触碰圣诞树顶的星星',
  ],

  /** 热可可冒出的冬日碎碎念（每次点击换一句） */
  cocoaLines: [
    '今天也想和你一起窝在沙发上看窗外下雪。',
    '你记得吗？上次你把可可洒在了毛衣上。',
    '外面再冷，家里有你就很暖。',
    '想和你一起把每个平凡的周末过成节日。',
    '你说要少糖，可我偷偷多放了一颗棉花糖。',
  ],

  /** 圣诞袜与树下礼盒里的专属兑换券 */
  coupons: [
    { id: 'hug', title: '无限次拥抱券', detail: '随时随地，凭此券兑换一个不限时长的拥抱。' },
    { id: 'supper', title: '深夜宵夜券', detail: '无论多晚，都陪你出门吃一顿热腾腾的宵夜。' },
    { id: 'movie', title: '选片特权券', detail: '今晚看什么电影，由你来决定，我负责爆米花。' },
    { id: 'trip', title: '周末出逃券', detail: '挑一个周末，我们去任何你想去的地方。' },
  ],

  /** 《周年告白长信》 */
  letter: {
    title: '周年告白长信',
    paragraphs: [
      '亲爱的：',
      '写下这封信的时候，窗外正好在下今年的第一场雪。屋子里很暖，我忽然很想把这些年攒下的、没说出口的话，一句一句讲给你听。',
      '谢谢你愿意和我一起，把普通的每一天过成值得纪念的日子。那些一起做饭、一起散步、一起发呆的时光，我都悄悄收在了心里。',
      '这一年里，我最喜欢的是你笑起来的样子——好像只要看到你，所有疲惫都会慢慢散掉。',
      '未来的日子，我想继续牵着你的手，去看更多的日出日落，把这个小小的家越装越满。',
      '周年快乐。',
      '—— 永远爱你的我',
    ],
  },

  /** 雪景窗台：今年想一起做的事 */
  wishes: [
    '一起去看一次极光',
    '一起做一顿完整的年夜饭',
    '一起把去年的照片洗出来挂满墙',
    '一起坐一趟没有目的地的火车',
    '一起在海边等到日出',
    '一起把下一个纪念日过得更浪漫',
  ],

  /**
   * 黑胶唱片机的歌单。
   * - type: 'musicbox' 使用内置的 Web Audio 八音盒旋律（无需任何音频文件）。
   * - type: 'file' 播放 public/audio/ 下的自定义音乐，例如
   *   { title: '我们的歌', type: 'file', src: '/audio/our-song.mp3' }。
   */
  playlist: [
    { title: '冬夜八音盒', type: 'musicbox', melody: 'winter' },
    { title: '星河摇篮曲', type: 'musicbox', melody: 'lullaby' },
  ] as PlaylistItem[],
}

export type PlaylistItem =
  | { title: string; type: 'musicbox'; melody: 'winter' | 'lullaby' }
  | { title: string; type: 'file'; src: string }

/** 计算从纪念日至今相爱的天数（至少为 1） */
export function daysTogether(now: Date = new Date()): number {
  const [y, m, d] = coupleConfig.anniversaryDate.split('-').map(Number)
  const start = new Date(y, m - 1, d)
  const diff = Math.floor((now.getTime() - start.getTime()) / 86_400_000)
  return Math.max(1, diff + 1)
}

export function dayCounterText(now: Date = new Date()): string {
  return coupleConfig.dayCounterTemplate.replace('{days}', String(daysTogether(now)))
}
