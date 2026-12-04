/**
 * 圣诞树 ⇄ 星河 的共享变形进度。
 * Galaxy 组件每帧推进 progress（线性 0→1），value 是给其它组件用的缓动值（0 = 实体树，1 = 星河）。
 */
export const galaxyMorph = {
  progress: 0,
  value: 0,
}

/** 星河展开所需的秒数 */
export const MORPH_DURATION = 2.8

export const smooth01 = (t: number) => t * t * (3 - 2 * t)
