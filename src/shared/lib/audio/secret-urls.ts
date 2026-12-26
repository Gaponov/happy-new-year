import { secretIds, type SecretId } from '../../config/secrets/index.ts'

/** Все семь эффектов поставляются локально, в том числе под базовым путём GitHub Pages. */
export function secretAudioUrls(baseUrl: string): Record<SecretId,string> {
  const base = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/'
  return Object.fromEntries(secretIds.map(id => [id, base + 'audio/' + id + '.wav'])) as Record<SecretId,string>
}
