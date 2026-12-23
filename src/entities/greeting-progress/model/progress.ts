export type Progress = { foundSecrets: 'lamp-switch'[]; soundEnabled: boolean }
export const initialProgress = (): Progress => ({ foundSecrets: [], soundEnabled: true })
export function awaken(progress: Progress, id: string) {
  if (id !== 'lamp-switch' || progress.foundSecrets.includes(id)) return { progress, discovered: false }
  return { progress: { ...progress, foundSecrets: ['lamp-switch'] } as Progress, discovered: true }
}
export function decodeProgress(raw: string | null): Progress {
  if (raw === null) return initialProgress()
  const value = JSON.parse(raw)
  if (!value || value.version !== 1 || !Array.isArray(value.foundSecrets) ||
    !value.foundSecrets.every((id: unknown) => typeof id === 'string') || typeof value.soundEnabled !== 'boolean') {
    throw new Error('Unsupported greeting save')
  }
  return { foundSecrets: value.foundSecrets.includes('lamp-switch') ? ['lamp-switch'] : [], soundEnabled: value.soundEnabled }
}
export const encodeProgress = (progress: Progress) => JSON.stringify({ version: 1, ...progress })
