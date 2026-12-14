/** 只在抵达以后显示操作提示，物件上的文字仍然是家里原来的故事。 */
export const journeys = {
  wetland: { name: '极光湿地', back: '回到窗边', tap: '轻点水面', heart: '唤起萤火' },
  meadow: { name: '月下花灯', back: '回到画室', tap: '轻触花丛', heart: '让花瓣起舞' },
  tide: { name: '荧光海岸', back: '回到家里', tap: '轻触海浪', heart: '放烟花' },
  clouds: { name: '云海浮岛', back: '回到电竞房', tap: '轻唤伙伴', heart: '让双星相遇' },
} as const

export type Destination = keyof typeof journeys

export function isDestination(phase: string): phase is Destination {
  return Object.hasOwn(journeys, phase)
}
