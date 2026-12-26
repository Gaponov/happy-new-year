import type { SecretId } from '../../../shared/config/secrets/index.ts'
export type { SecretId } from '../../../shared/config/secrets/index.ts'

export type Point = [number, number, number]
export const houses = [
  { id: 'first-house', position: [-1.6, 0, -1.5] as Point, height: 1.65, color: '#667f9c' },
  { id: 'bakery', position: [-2.4, 0, 1] as Point, height: 1.15, color: '#8a667d' },
  { id: 'keeper', position: [1.4, 0, 2.2] as Point, height: 1.35, color: '#637b8e' },
]
export const secrets = [
  { id: 'lamp-switch', name: 'Выключатель на фонаре', position: [-0.75, 0.8, 2.8] as Point, shape: 'switch' },
  { id: 'woodpile', name: 'Поленница за домом', position: [-1.6, 0.25, -2.35] as Point, shape: 'wood' },
  { id: 'bakery-bell', name: 'Колокольчик пекарни', position: [-3.16, 1.15, 1] as Point, shape: 'bell' },
  { id: 'weathercock', name: 'Флюгер-петушок', position: [-1.6, 2.6, -1.5] as Point, shape: 'bird' },
  { id: 'tree-plug', name: 'Штекер у ёлки', position: [0.65, 0.16, -0.5] as Point, shape: 'plug' },
  { id: 'mitten', name: 'Варежка в сугробе', position: [1.4, 0.25, -2.8] as Point, shape: 'mitten' },
  { id: 'frozen-bell', name: 'Замёрзший колокольчик', position: [2.85, 0.25, -1.1] as Point, shape: 'ice' },
] as const satisfies readonly { id: SecretId; name: string; position: Point; shape: string }[]
