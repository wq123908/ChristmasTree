export type TourSpot = {
  id: string
  label: string
  position: [number, number, number]
  lookAt: [number, number, number]
}

/** 底部「角落导览」快捷点位：点击后平滑飞镜抵达 */
export const tourSpots: TourSpot[] = [
  { id: 'panorama', label: '客厅全景', position: [-3.2, 1.7, 2.9], lookAt: [0.9, 1.25, -1.3] },
  { id: 'tree', label: '圣诞树', position: [0.48, 1.58, 2.48], lookAt: [0, 1.38, -0.9] },
  { id: 'photos', label: '照片墙', position: [-1.0, 1.55, 0.3], lookAt: [-4, 1.6, 0.15] },
  { id: 'cinema', label: '家庭影院', position: [0.73, 1.58, 1.19], lookAt: [3.52, 1.14, 0.05] },
  { id: 'desk', label: '窗边书桌', position: [-1.66, 1.58, -3.38], lookAt: [-3.0, 0.91, -5.1] },
  { id: 'window', label: '雪景窗台', position: [1.2, 1.58, -3.5], lookAt: [2.3, 1.36, -5.5] },
]
