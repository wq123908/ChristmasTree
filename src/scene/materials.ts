import * as THREE from 'three'
import { getTextures } from './assets'

function std(params: THREE.MeshStandardMaterialParameters) {
  return new THREE.MeshStandardMaterial({ metalness: 0, ...params })
}

function build() {
  const t = getTextures()
  return {
    wall: std({ color: '#f6f0e6', map: t.wall.map, roughnessMap: t.wall.roughnessMap, bumpMap: t.wall.bumpMap, bumpScale: 0.8, roughness: 1 }),
    ceiling: std({ color: '#faf5ee', map: t.ceiling.map, roughnessMap: t.ceiling.roughnessMap, bumpMap: t.ceiling.bumpMap, bumpScale: 0.5, roughness: 1 }),
    wood: std({ color: '#8f735e', map: t.wood.map, roughnessMap: t.wood.roughnessMap, bumpMap: t.wood.bumpMap, bumpScale: 0.8, roughness: 1 }),
    woodDark: std({ color: '#5e4030', map: t.wood.map, roughnessMap: t.wood.roughnessMap, bumpMap: t.wood.bumpMap, bumpScale: 0.8, roughness: 1 }),
    doorWood: std({ color: '#7a4c2e', map: t.woodVert.map, roughnessMap: t.woodVert.roughnessMap, bumpMap: t.woodVert.bumpMap, bumpScale: 0.8, roughness: 1 }),
    doorPanel: std({ color: '#96643e', map: t.woodVert.map, roughnessMap: t.woodVert.roughnessMap, bumpMap: t.woodVert.bumpMap, bumpScale: 0.8, roughness: 1 }),
    woodLight: std({ color: '#c4a07c', map: t.woodFine.map, roughnessMap: t.woodFine.roughnessMap, bumpMap: t.woodFine.bumpMap, bumpScale: 0.6, roughness: 1 }),
    woodWhite: std({ color: '#efe6d8', map: t.wood.map, roughnessMap: t.wood.roughnessMap, bumpMap: t.wood.bumpMap, bumpScale: 0.6, roughness: 1 }),
    knitCream: std({ color: '#f0e4cf', map: t.knit.map, roughnessMap: t.knit.roughnessMap, bumpMap: t.knit.bumpMap, bumpScale: 2.2, roughness: 1 }),
    knitRed: std({ color: '#b4483d', map: t.knit.map, roughnessMap: t.knit.roughnessMap, bumpMap: t.knit.bumpMap, bumpScale: 2.2, roughness: 1 }),
    knitGreen: std({ color: '#55705a', map: t.knit.map, roughnessMap: t.knit.roughnessMap, bumpMap: t.knit.bumpMap, bumpScale: 2.2, roughness: 1 }),
    knitMustard: std({ color: '#cf9a45', map: t.knit.map, roughnessMap: t.knit.roughnessMap, bumpMap: t.knit.bumpMap, bumpScale: 2.2, roughness: 1 }),
    fabric: std({ color: '#dccdb6', map: t.knitFine.map, roughnessMap: t.knitFine.roughnessMap, bumpMap: t.knitFine.bumpMap, bumpScale: 0.8, roughness: 1 }),
    brick: std({ color: '#ffffff', map: t.brick.map, roughnessMap: t.brick.roughnessMap, bumpMap: t.brick.bumpMap, bumpScale: 2.4, roughness: 1 }),
    pine: std({ color: '#ffffff', map: t.pine.map, roughnessMap: t.pine.roughnessMap, bumpMap: t.pine.bumpMap, bumpScale: 1.6, roughness: 1 }),
    paper: std({ color: '#fbf5e8', map: t.paper.map, roughnessMap: t.paper.roughnessMap, bumpMap: t.paper.bumpMap, bumpScale: 0.4, roughness: 1 }),
    dark: std({ color: '#140f0d', roughness: 1 }),
    stone: std({ color: '#5b5550', roughness: 0.85 }),
    brass: std({ color: '#e0b25c', metalness: 1, roughness: 0.22, envMapIntensity: 1.4 }),
    gold: std({ color: '#f0c66e', metalness: 1, roughness: 0.28, envMapIntensity: 1.3 }),
    iron: std({ color: '#2a2523', metalness: 0.8, roughness: 0.5 }),
    ceramic: std({ color: '#f7f2ea', roughness: 0.25, envMapIntensity: 0.9 }),
    porchWall: std({ color: '#54443a', map: t.wall.map, roughnessMap: t.wall.roughnessMap, bumpMap: t.wall.bumpMap, bumpScale: 1, roughness: 1 }),
    porchFloor: std({ color: '#5a3d28', map: t.wood.map, roughnessMap: t.wood.roughnessMap, bumpMap: t.wood.bumpMap, bumpScale: 1.2, roughness: 1 }),
  }
}

export type Materials = ReturnType<typeof build>

let cache: Materials | null = null

export function getMaterials(): Materials {
  if (!cache) cache = build()
  return cache
}
