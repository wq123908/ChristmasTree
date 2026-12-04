import { TREE } from './layout'

/** 圣诞树的锥形轮廓参数（圣诞树与星河粒子共用，保证粒子能贴合树形） */
export const Y_BASE = 0.42
export const FOLIAGE = 2.15
export const radiusAt = (f: number) => TREE.baseRadius * (1 - f) + 0.06
