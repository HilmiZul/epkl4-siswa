// Nilai TTL cache dalam milidetik.
// ini adalaha lama masa berlaku cache dalam memory
export const CACHE_TTL = {
  elements: 30 * 60 * 1000,
  reference: 5 * 60 * 1000,
  journal: 60 * 1000,
  grade: 5 * 60 * 1000,
  project: 5 * 60 * 1000,
  mood: 60 * 1000,
} as const

// Memeriksa apakah data cache masih segar berdasarkan waktu pengambilan.
export function isFresh(fetchedAt: number, ttl: number): boolean {
  return fetchedAt > 0 && Date.now() - fetchedAt < ttl
}

// Membuat key cache yang mudah dibaca dan tidak mengandung nilai kosong.
export function createCacheKey(...parts: Array<string | number | null | undefined>): string {
  return parts.filter((part) => part !== null && part !== undefined && part !== '').join(':')
}

// Menghapus semua key cache yang memiliki prefix tertentu.
export function removeCacheKeys(cache: Record<string, unknown>, prefix: string): void {
  for (const key of Object.keys(cache)) {
    if (key.startsWith(prefix)) delete cache[key]
  }
}

// Menunggu satu putaran microtask agar loading state sempat tampil.
export function nextTickPromise(): Promise<void> {
  return Promise.resolve()
}
