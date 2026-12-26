import { isSecretId, secretIds, type SecretId } from '../../../shared/config/secrets/index.ts'

export type Progress = {
  readonly foundSecrets: readonly SecretId[]
  readonly soundEnabled: boolean
  readonly finaleCompleted: boolean
}

export const initialProgress = (): Progress => ({ foundSecrets: [], soundEnabled: true, finaleCompleted: false })
export const isComplete = (progress: Progress) => progress.foundSecrets.length === secretIds.length
export const lastFoundSecret = (progress: Progress): SecretId | null => progress.foundSecrets.at(-1) ?? null
export const resetProgress = (progress: Progress): Progress => ({ ...initialProgress(), soundEnabled: progress.soundEnabled })
export const finishProgress = (progress: Progress): Progress =>
  isComplete(progress) && !progress.finaleCompleted ? { ...progress, finaleCompleted: true } : progress

export type Discovery =
  | { progress: Progress; discovered: false }
  | { progress: Progress; discovered: true; id: SecretId; becameLast: boolean }

export function awaken(progress: Progress, id: string): Discovery {
  if (!isSecretId(id) || progress.foundSecrets.includes(id)) return { progress, discovered: false }
  const next = { ...progress, foundSecrets: [...progress.foundSecrets, id] }
  return { progress: next, discovered: true, id, becameLast: isComplete(next) }
}

export function decodeProgress(raw: string | null): Progress {
  if (raw === null) return initialProgress()
  const value: unknown = JSON.parse(raw)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Unsupported greeting save')
  }
  const { version, foundSecrets, soundEnabled, finaleCompleted } = value as Record<string, unknown>
  if ((version !== 1 && version !== 2) || !Array.isArray(foundSecrets) ||
    !foundSecrets.every((id: unknown) => typeof id === 'string') || typeof soundEnabled !== 'boolean') {
    throw new Error('Unsupported greeting save')
  }
  // В версии 1 другие шесть деталей были временными, даже если попали в запись.
  if (version === 1) {
    return { ...initialProgress(), foundSecrets: foundSecrets.includes('lamp-switch') ? ['lamp-switch'] : [], soundEnabled }
  }
  if (typeof finaleCompleted !== 'boolean') throw new Error('Unsupported greeting save')
  const unique = [...new Set(foundSecrets.filter(isSecretId))]
  return {
    foundSecrets: unique,
    soundEnabled,
    finaleCompleted: unique.length === secretIds.length && finaleCompleted,
  }
}

export const encodeProgress = (progress: Progress) => JSON.stringify({
  version: 2,
  foundSecrets: progress.foundSecrets,
  soundEnabled: progress.soundEnabled,
  finaleCompleted: progress.finaleCompleted,
})
