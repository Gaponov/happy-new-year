export type StoragePort = Pick<Storage, 'getItem' | 'setItem'>
export const greetingKey = 'happy-new-year:greeting'
export function readStorage(getStorage: () => StoragePort, key: string) {
  try { return { value: getStorage().getItem(key), failed: false } }
  catch { return { value: null, failed: true } }
}
export function writeStorage(getStorage: () => StoragePort, key: string, value: string) {
  try { getStorage().setItem(key, value); return true }
  catch { return false }
}
