export const secretIds = [
  'lamp-switch',
  'woodpile',
  'bakery-bell',
  'weathercock',
  'tree-plug',
  'mitten',
  'frozen-bell',
] as const

export type SecretId = typeof secretIds[number]

const knownIds: ReadonlySet<string> = new Set(secretIds)

export function isSecretId(value: unknown): value is SecretId {
  return typeof value === 'string' && knownIds.has(value)
}
