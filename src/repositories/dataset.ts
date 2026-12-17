import { freshSnapshot, type StoragePort } from './localStorage'
import { extended } from '../fixtures/extended'

export const sample = new URLSearchParams(location.search).get('dataset') === 'sample'
export const scoped = (key: string) => (sample ? 'sample.' + key : key)
export function initialData() {
  return sample ? extended(freshSnapshot()) : freshSnapshot()
}

function scopedStorage(
  open: () => Storage,
): Required<Omit<StoragePort, 'initial'>> & Pick<StoragePort, 'initial'> {
  return {
    getItem: (key) => open().getItem(scoped(key)),
    setItem: (key, value) => open().setItem(scoped(key), value),
    removeItem: (key) => open().removeItem(scoped(key)),
  }
}
export const business = scopedStorage(() => window.localStorage)
if (sample) business.initial = initialData
export const navigation = scopedStorage(() => window.sessionStorage)
