/**
 * 圣诞树 ⇄ 星河 的共享变形进度。
 * Galaxy 组件每帧推进 progress（线性 0→1），value 是给其它组件用的缓动值（0 = 实体树，1 = 星河）。
 */
export const galaxyMorph = {
  hold: false,
  progress: 0,
  value: 0,
}

/** 星河展开所需的秒数 */
export const MORPH_DURATION = 3.45

export const smooth01 = (t: number) => t * t * (3 - 2 * t)

/** 使用与镜头相同的时间步长，切回后台时限制跳帧距离。 */
export function advanceMorph(open: boolean, delta: number) {
  if (!galaxyMorph.hold) {
    const step = Math.min(delta, 0.14) / MORPH_DURATION
    galaxyMorph.progress = Math.max(0, Math.min(1, galaxyMorph.progress + (open ? step : -step)))
    galaxyMorph.value = smooth01(galaxyMorph.progress)
  }
  return galaxyMorph.value
}
