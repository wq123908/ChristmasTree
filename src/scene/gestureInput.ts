/**
 * 手势引擎与 3D 场景之间的共享输入（由 GestureController 每帧写入，场景组件读取）。
 * - gestureInput：手掌移动 → 视角环顾与前后移动
 * - gesturePointer：指尖位置（NDC）→ 星河 Shader 的 uPointer3D
 */
export const gestureInput = {
  active: false,
  yawRate: 0,
  pitchRate: 0,
  move: 0,
}

export const gesturePointer = {
  active: false,
  x: 0,
  y: 0,
}
