/**
 * 3D 场景（Canvas 内）与 DOM 胶囊层（Canvas 外）共享的引用表：
 * 胶囊的 DOM 节点由 CapsuleLayer 注册，SpotCapsules 每帧把它们投影到屏幕。
 */
export const capsuleElements: Record<string, HTMLDivElement | null> = {}
export const capsuleShown: Record<string, boolean> = {}
