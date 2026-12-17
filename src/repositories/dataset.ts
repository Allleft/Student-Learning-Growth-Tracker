import { freshSnapshot, type StoragePort } from './localStorage'
import { fullYear, fixtureVersion } from '../fixtures/fullYear'
import { extended } from '../fixtures/extended'

export const sample = new URLSearchParams(location.search).get('dataset') === 'sample'
export const annual = sample && new URLSearchParams(location.search).get('year') === '2026'
const prefix = annual ? 'sample.' + fixtureVersion + '.' : sample ? 'sample.' : ''
export const scoped = (key: string) => prefix + key
export function initialData() {
  if (annual) return fullYear(freshSnapshot())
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
