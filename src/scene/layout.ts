/** 房间与门廊的空间常量（单位：米），所有组件与碰撞共用 */
export const ROOM = {
  halfX: 4,
  halfZ: 3.5,
  height: 3.4,
  wall: 0.12,
} as const

export const DOOR = {
  /** 门洞中心 x */
  centerX: 0,
  width: 1.0,
  height: 2.15,
  /** 铰链位置（门板绕此点向屋内旋转） */
  hingeX: -0.5,
  /** 墙面内表面 z */
  z: ROOM.halfZ,
} as const

export const PORCH = {
  halfX: 1.7,
  from: ROOM.halfZ + ROOM.wall,
  to: 6.9,
  height: 2.75,
} as const

export const TREE = {
  x: 0,
  z: -0.9,
  height: 2.7,
  baseRadius: 0.95,
} as const

/** 相机初始机位：门廊外正对木门 */
export const PORCH_CAMERA = {
  position: [0, 1.5, 6.65] as [number, number, number],
  lookAt: [0, 1.3, 3.5] as [number, number, number],
}

/** 推门后运镜终点：客厅全景 */
export const HOME_CAMERA = {
  position: [0, 1.7, 3.15] as [number, number, number],
  lookAt: [0, 1.62, -0.9] as [number, number, number],
}

/** 星河展开后的身处深空机位 */
export const GALAXY_CAMERA = {
  position: [0, 1.6, 1.35] as [number, number, number],
  lookAt: [0, 1.75, -1.2] as [number, number, number],
}

/** 星河漂浮的软约束中心 */
export const GALAXY_ANCHOR: [number, number, number] = [0, 1.6, 0]

export const EYE_HEIGHT = 1.6
export const PLAYER_RADIUS = 0.3

/** 行走碰撞体：XZ 平面上的轴对齐矩形 [minX, maxX, minZ, maxZ] */
export const OBSTACLES: ReadonlyArray<readonly [number, number, number, number]> = [
  [-0.78, 0.78, -1.68, -0.12], // 圣诞树
  [1.45, 2.4, -1.15, 0.75], // 沙发
  [2.48, 3.32, -0.62, 0.22], // 茶几
  [3.45, 4, -1.2, 0.8], // 壁炉
  [1.62, 2.18, 0.88, 1.42], // 唱片机边几
  [-3.68, -2.12, -3.5, -2.72], // 书桌
  [-3.18, -2.62, -2.62, -2.08], // 椅子
  [0.55, 3.45, -3.5, -2.82], // 窗台坐垫
  [-1.9, -0.9, 3.02, 3.5], // 玄关小桌
  [-2.55, -2.05, 2.9, 3.4], // 衣帽架
  [-4, -3.62, -2.6, -1.7], // 书架
  [-1.6, -0.9, -3.45, -2.75], // 落地绿植
]
