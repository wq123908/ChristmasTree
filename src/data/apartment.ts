import { SPOTS } from './spots'

export type Rect = [number, number, number, number]
export const rooms = {
  living: { label: '客厅', rect: [-4, 4, -5.5, 3.5] },
  master: { label: '主卧', rect: [-9, -4, -7.5, -1.4] },
  second: { label: '双人电竞房', rect: [-9, -4, -1.4, 3.5] },
  studio: { label: '客卧 · 画室', rect: [4, 9, -7.5, -3.15] },
  kitchen: { label: '厨房', rect: [4, 9, -3.15, 1.2] },
  bath: { label: '浴室', rect: [4, 9, 1.2, 3.5] },
  garden: { label: '空中花园', rect: [-4, 4, -7.5, -5.5] },
} satisfies Record<string, { label: string; rect: Rect }>
export type Zone = keyof typeof rooms
export type Wing = Exclude<Zone, 'living' | 'garden'>
export const roomIds = Object.keys(rooms) as Zone[]
export type Doorway = { zone: Wing; x: number; from: number; to: number }
export const doorways: Doorway[] = [
  { zone: 'master', x: -4, from: -3.7, to: -2.35 },
  { zone: 'second', x: -4, from: 1.98, to: 3.1 },
  { zone: 'studio', x: 4, from: -5.12, to: -3.72 },
  { zone: 'kitchen', x: 4, from: -2.91, to: -1.4 },
  { zone: 'bath', x: 4, from: 1.78, to: 2.97 },
]
export const gardenDoor = [-1.5, 0.35] as const
export const partitions: Rect[] = [
  [-9, -4, -1.46, -1.34],
  [4, 9, -3.21, -3.09],
  [4, 9, 1.14, 1.26],
  [-4, gardenDoor[0], -5.55, -5.45],
  [gardenDoor[1], 4, -5.55, -5.45],
]
for (const x of [-4, 4]) {
  let start = -7.5
  const left = x < 0 ? x - 0.12 : x
  for (const door of doorways.filter((d) => d.x === x)) {
    partitions.push([left, left + 0.12, start, door.from])
    start = door.to
  }
  partitions.push([left, left + 0.12, start, 3.5])
}

export function zoneAt(x: number, z: number): Zone {
  if (x < -4) return z < -1.4 ? 'master' : 'second'
  if (x > 4) return z < -3.15 ? 'studio' : z < 1.2 ? 'kitchen' : 'bath'
  return z < -5.5 ? 'garden' : 'living'
}

const spotsInLivingRoom = new Set(Object.keys(SPOTS))
export function canReachSpot(x: number, z: number, id?: string) {
  if (!id) return true
  const zone = zoneAt(x, z)
  if (id === 'ac' || id === 'pc' || id === 'gamingSeat') return zone === 'second'
  if (id === 'bedside') return zone === 'master'
  if (spotsInLivingRoom.has(id)) return zone === 'living' && z <= 3.5
  if (roomIds.includes(id as Zone)) return zone === id
  return true
}
