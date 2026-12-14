/**
 * 情侣专属配置：改这里即可定制标题、纪念日、门牌文案与所有惊喜内容。
 * 照片、星河密语等数据在 src/data/memories.ts 等文件中单独维护。
 */
export const coupleConfig = {
  /** 首页主标题 */
  title: '我们的小家',
  /** 副标题 */
  subtitle: '2019.12.25　·　七周年',
  /** 门牌上的小字 */
  doorPlate: '我们的小家 · 2019.12.25',
  /** 在一起的起始日期（YYYY-MM-DD，本地时区） */
  anniversaryDate: '2019-12-25',
  /** 计时器文案模板，{days} 会被替换成天数 */
  dayCounterTemplate: '我们相爱的第 {days} 天',
  /** 开场按钮文案 */
  enterButton: '推开这扇门',
  /** 推门后顶部淡出的提示 */
  welcomeLine: '欢迎回家',

  /** 玄关迎宾纸条（每行一段） */
  welcomeNote: [
    '欢迎回家。',
    '钥匙有两把。这一把是你的。',
    '厨房有蛋糕，画室里有幅画想送你。',
    '逛累了，就来圣诞树下找我。',
  ],

  /** 热可可冒出的冬日碎碎念（每次点击换一句） */
  cocoaLines: [
    '今天也想和你一起窝在沙发上看窗外下雪。',
    '捧一会儿杯子，等手暖了再喝。',
    '外面再冷，家里有你就很暖。',
    '想和你一起把每个平凡的周末过成节日。',
    '最后一颗棉花糖给你，杯子我来洗。',
  ],

  /** 树下礼盒里的专属兑换券 */
  giftCoupons: [
    { id: 'gift2', title: '两个人的晚饭', detail: '挑一道我们都没做过的菜。你来尝味道，我负责洗菜和收拾厨房。' },
    { id: 'gift3', title: '牵手散步券', detail: '找个不用赶路的傍晚。路口往哪儿拐都听你的，走累了就一起回家。' },
    { id: 'gift4', title: '给你画一张像', detail: '给我一张纸，借我十分钟，坐在对面让我好好看看你。画得像不像，都要签名送给你。' },
    { id: 'gift5', title: '只有我们的电影夜', detail: '手机都收起来。你挑电影，我备零食。看到一半睡着的话，下次还从这里接着看。' },
  ],
  coupons: [
    { id: 'hug', title: '无限次拥抱券', detail: '随时随地，凭此券兑换一个不限时长的拥抱。' },
    { id: 'supper', title: '深夜宵夜券', detail: '无论多晚，都陪你出门吃一顿热腾腾的宵夜。' },
    { id: 'movie', title: '选片特权券', detail: '今晚看什么电影，由你来决定，我负责爆米花。' },
    { id: 'trip', title: '周末出逃券', detail: '挑一个周末，我们去任何你想去的地方。' },
  ],

  /** 《周年告白长信》 */
  letter: {
    title: '写给你，和我们以后的家',
    paragraphs: [
      '亲爱的，',
      '2019 年 12 月 25 日，我们在一起了。从那天起，每年一到十二月，街上的圣诞树就开始替我倒数，我们又快多过一年了。',
      '七周年想送你什么，我想来想去，还是最想给你一个家。',
      '所以我先在这里做了一扇门。想象着有一天，你推门进来，我能很自然地接过你手里的东西，问你一句，今天想吃什么？',
      '我在窗边留了两个挨在一起的位置，也在桌上放了两台电脑。想象着某个周末，我们各玩各的，偶尔一转头，就能看到你。照片墙有一格空着，等我们一起挑。',
      '还有一件事，差点忘了说。圣诞树上的那颗星星，你碰一下。我想和你一起看。',
      '七周年快乐。以后每次说起回家，我都希望我们指的是同一个地方。',
      '爱你的我',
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
  const start = Date.UTC(y, m - 1, d)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = (today - start) / 86_400_000
  return Math.max(1, diff + 1)
}

export function dayCounterText(now: Date = new Date()): string {
  return coupleConfig.dayCounterTemplate.replace('{days}', String(daysTogether(now)))
}
