export type TourSpot = {
  id: string
  label: string
  position: [number, number, number]
  lookAt: [number, number, number]
}

/** 底部「角落导览」快捷点位：点击后平滑飞镜抵达（机位按电影镜头 fov 40 调校） */
export const tourSpots: TourSpot[] = [
  { id: 'panorama', label: '客厅全景', position: [-3.2, 1.7, 2.9], lookAt: [0.9, 1.25, -1.3] },
  { id: 'tree', label: '圣诞树', position: [1.1, 1.3, 2.6], lookAt: [0, 0.85, -0.9] },
  { id: 'photos', label: '照片墙', position: [-1.0, 1.55, 0.3], lookAt: [-4, 1.6, 0.15] },
  { id: 'fireplace', label: '壁炉沙发', position: [0.6, 1.6, 2.4], lookAt: [3.4, 0.85, -0.3] },
  { id: 'desk', label: '窗边书桌', position: [-1.3, 1.55, -1.2], lookAt: [-3.0, 0.85, -3.1] },
  { id: 'window', label: '雪景窗台', position: [1.2, 1.5, -1.5], lookAt: [2.3, 1.25, -3.5] },
]
