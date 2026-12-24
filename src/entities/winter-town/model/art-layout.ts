import type { Point, SecretId } from './layout.ts'

export type ArtPlacement = { position: Point; rotation: number; scale: Point }
const place = (position: Point, scale: Point = [1, 1, 1], rotation = 0): ArtPlacement => ({ position, scale, rotation })

// Размещения художественного города; размеры моделей сохраняются при расширении острова.
export const artLayout = {
  keeper: place([2.65, 0, 3], [.67, .67, .67]),
  'first-house': place([-2.8, 0, -2.7], [.8, .91, .8]),
  bakery: place([-3.4, 0, 2.1], [.7, .66, .7]),
  tree: place([.75, 0, -.3], [1.08, 1.16, 1.08]),
  bridge: place([4.7, 0, -1.8]),
  snowman: place([1.65, 0, -4.8]),
  arch: place([0, 0, 5.1]),
  'lamp-0': place([.55, 0, 3.9], [.8, .8, .8]),
  'lamp-1': place([-1.25, 0, 2.1], [.72, .72, .72]),
  'lamp-2': place([-1.5, 0, -.05], [.72, .72, .72]),
  'lamp-3': place([3.1, 0, .55], [.72, .72, .72]),
} satisfies Record<string, ArtPlacement>
export type ArtObjectId = keyof typeof artLayout
export type ArtLayout = Record<ArtObjectId, ArtPlacement>

export const artStreamSurfaceY = .22

export const artAnchors = {
  keeper: { sign: [0, 1.81, 1.19], chimney: [-.7, 3.44, -.52], eaveLeft: [-1.3, 2.17, 1.35], eaveRight: [1.3, 2.17, 1.35], door: [.5, .37, 1.09] },
  'first-house': { woodpile: [.15, .23, -1.48], weathercock: [.55, 3.1, -.15], chimney: [-.7, 3.44, -.52], window: [-.72, 1.1, 1.1], eaveLeft: [-1.3, 2.17, 1.35], eaveRight: [1.3, 2.17, 1.35], roofSnow: [1.05, 2.47, 1.18] },
  bakery: { bell: [-1.43, 1.45, .05], sideDoor: [-1.29, .35, .05], display: [-.72, 1.1, 1.16], eaveLeft: [-1.3, 2.17, 1.35], eaveRight: [1.3, 2.17, 1.35] },
  tree: { plug: [0, .24, -1.22], star: [0, 3.72, 0] },
  bridge: { bell: [0, .45, 0], water: [0, artStreamSurfaceY, 0] },
  snowman: { mitten: [.48, .2, .2] },
  arch: { sign: [0, 1.9, .06] },
  'lamp-0': { switch: [0, .8, .16], bulb: [0, 1.93, 0] },
  'lamp-1': { bulb: [0, 1.93, 0] },
  'lamp-2': { bulb: [0, 1.93, 0] },
  'lamp-3': { bulb: [0, 1.93, 0] },
} satisfies Record<ArtObjectId, Record<string, Point>>

export const artSecretBindings = [
  { id: 'lamp-switch', parent: 'lamp-0', anchor: 'switch' },
  { id: 'woodpile', parent: 'first-house', anchor: 'woodpile' },
  { id: 'bakery-bell', parent: 'bakery', anchor: 'bell' },
  { id: 'weathercock', parent: 'first-house', anchor: 'weathercock' },
  { id: 'tree-plug', parent: 'tree', anchor: 'plug' },
  { id: 'mitten', parent: 'snowman', anchor: 'mitten' },
  { id: 'frozen-bell', parent: 'bridge', anchor: 'bell' },
] as const satisfies readonly { id: SecretId; parent: ArtObjectId; anchor: string }[]

export function transformArtPoint(local: Point, placement: ArtPlacement): Point {
  const [x, y, z] = local.map((v, i) => v * placement.scale[i])
  const c = Math.cos(placement.rotation), s = Math.sin(placement.rotation)
  return [placement.position[0] + x * c + z * s, placement.position[1] + y, placement.position[2] - x * s + z * c]
}
export function artWorldAnchor(parent: ArtObjectId, anchor: string, layout: ArtLayout = artLayout): Point {
  const point = (artAnchors[parent] as Record<string, Point>)[anchor]
  if (!point) throw new Error(`Неизвестная привязка: ${parent}/${anchor}`)
  return transformArtPoint(point, layout[parent])
}
export function artSecretPosition(id: SecretId, layout: ArtLayout = artLayout): Point {
  const binding = artSecretBindings.find(item => item.id === id)!
  return artWorldAnchor(binding.parent, binding.anchor, layout)
}
export const artIslandRadius = 7
export const artPaths: Point[][] = [
  [[0, .07, 5.1], [0, .07, 3.2], [-.7, .07, 1.7], [-.7, .07, .8]],
  [[-.7, .07, 1.2], [-1.6, .07, 2.7], [-3.05, .07, 3.6]],
  [[-.7, .07, .8], [-1.2, .07, -.8], [-2.4, .07, -1.15]],
  [[0, .07, 3.2], [1, .07, 4.4], [2.985, .07, 4.4]],
  [[.7, .07, 1.5], [2.5, .07, 1.35], [3.45, .07, -1.8]],
]
export const artIslandPositions: Point[] = [[-7.8, 1.5, -3.6], [8, 1.9, -3.2], [.2, 2.2, -8.25]]
export const artBounds = { sleeping: { min: [-7.5, -1.9, -7.5] as Point, max: [7.5, 5.2, 7.5] as Point }, festive: { min: [-9.15, -1.9, -9.6] as Point, max: [9.2, 5.2, 7.5] as Point } }
export const artView = { target: [0, .7, 0] as Point, direction: [9, 8, 12] as Point }

// Поза и габариты передаются через виджет; сущность не управляет камерой.
export const artFraming = {width:19.4,height:16,target:artView.target}
export const artFinaleView = {width:19.4,height:16,padding:1.13,bounds:artBounds.festive,pose:{position:[13,12,17] as Point,target:[0,1.3,-.6] as Point}}
