import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { setPocketBaseClient } from '~/composables/pocketBaseClient'
import { useRealtimeStore } from '~/stores/realtime'
import { createFakePocketBase } from './helpers/fakePocketBase'

function createFakeWithAuth() {
  const unsubscribes: Array<ReturnType<typeof vi.fn>> = []
  const fake = createFakePocketBase({
    jurnal: {
      subscribe: () => {
        const unsubscribe = vi.fn(async () => {})
        unsubscribes.push(unsubscribe)
        return unsubscribe
      },
    },
    jurnal_komentar: {
      subscribe: () => {
        const unsubscribe = vi.fn(async () => {})
        unsubscribes.push(unsubscribe)
        return unsubscribe
      },
    },
    siswa: {
      subscribe: () => {
        const unsubscribe = vi.fn(async () => {})
        unsubscribes.push(unsubscribe)
        return unsubscribe
      },
    },
    pemetaan: {
      subscribe: () => {
        const unsubscribe = vi.fn(async () => {})
        unsubscribes.push(unsubscribe)
        return unsubscribe
      },
    },
    nilai: {
      subscribe: () => {
        const unsubscribe = vi.fn(async () => {})
        unsubscribes.push(unsubscribe)
        return unsubscribe
      },
    },
    proyek: {
      subscribe: () => {
        const unsubscribe = vi.fn(async () => {})
        unsubscribes.push(unsubscribe)
        return unsubscribe
      },
    },
  })

  fake.authStore.isValid = true
  fake.authStore.record = {
    id: 'user1',
    username: 'bun',
    siswa: 'student1',
    program_keahlian: 'program1',
  }

  return { fake, unsubscribes }
}

describe('realtime store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('mendaftarkan subscription untuk semua collection yang dipakai', async () => {
    const { fake } = createFakeWithAuth()
    setPocketBaseClient(fake as any)

    const realtime = useRealtimeStore()
    await realtime.start('user1')

    expect(realtime.started).toBe(true)
    expect(fake.calls.subscribe.map((call) => call[0])).toEqual([
      'jurnal',
      'jurnal_komentar',
      'siswa',
      'pemetaan',
      'nilai',
      'proyek',
    ])
  })

  it('tidak mendaftar ulang untuk user yang sama', async () => {
    const { fake } = createFakeWithAuth()
    setPocketBaseClient(fake as any)

    const realtime = useRealtimeStore()
    await realtime.start('user1')
    await realtime.start('user1')

    expect(fake.calls.subscribe).toHaveLength(6)
  })

  it('menghentikan semua subscription saat stop', async () => {
    const { fake, unsubscribes } = createFakeWithAuth()
    setPocketBaseClient(fake as any)

    const realtime = useRealtimeStore()
    await realtime.start('user1')
    await realtime.stop()

    expect(realtime.started).toBe(false)
    expect(unsubscribes).toHaveLength(6)
    for (const unsubscribe of unsubscribes) expect(unsubscribe).toHaveBeenCalled()
  })

  it('mengganti subscription ketika user berganti', async () => {
    const { fake } = createFakeWithAuth()
    setPocketBaseClient(fake as any)

    const realtime = useRealtimeStore()
    await realtime.start('user1')
    await realtime.start('user2')

    expect(fake.calls.subscribe).toHaveLength(12)
    expect(realtime.started).toBe(true)
  })
})
