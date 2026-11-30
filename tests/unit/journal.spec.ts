import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { setPocketBaseClient } from '~/composables/pocketBaseClient'
import { useJournalStore } from '~/stores/journal'
import { createFakePocketBase, listOf, notFoundError } from './helpers/fakePocketBase'

const record = { id: 'user1', username: 'bun', siswa: 'student1', program_keahlian: 'program1' }

function createFakeWithAuth(handlers = {}) {
  const fake = createFakePocketBase(handlers)
  fake.authStore.isValid = true
  fake.authStore.record = record
  setPocketBaseClient(fake as any)
  return fake
}

describe('journal store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('mengambil jurnal halaman pertama dan memformat tanggal', async () => {
    const journals = [
      { id: 'j1', deskripsi: 'A', isValid: true, created: '2026-11-30T10:00:00.000Z' },
      { id: 'j2', deskripsi: 'B', isValid: false, created: '2026-11-29T10:00:00.000Z' },
    ]
    const fake = createFakeWithAuth({
      jurnal: { getList: () => listOf(journals) },
    })

    const journal = useJournalStore()
    const result = await journal.fetchJournals()

    expect(result.items).toHaveLength(2)
    expect(result.items[0].created).not.toBe(journals[0].created)
    expect(journal.notValidCount).toBe(1)
    expect(fake.calls.getList[0][3]).toMatchObject({ filter: 'siswa="user1"' })
  })

  it('memakai cache saat daftar jurnal diminta ulang', async () => {
    const fake = createFakeWithAuth({
      jurnal: { getList: () => listOf([{ id: 'j1', created: '2026-11-30T10:00:00.000Z' }]) },
    })

    const journal = useJournalStore()
    await journal.fetchJournals()
    await journal.fetchJournals()

    expect(fake.calls.getList).toHaveLength(1)
  })

  it('mengambil ulang jurnal saat force refresh', async () => {
    const fake = createFakeWithAuth({
      jurnal: { getList: () => listOf([{ id: 'j1', created: '2026-11-30T10:00:00.000Z' }]) },
    })

    const journal = useJournalStore()
    await journal.fetchJournals()
    await journal.fetchJournals({ force: true })

    expect(fake.calls.getList).toHaveLength(2)
  })

  it('mengganti filter jurnal dan mengosongkan daftar lama', async () => {
    const fake = createFakeWithAuth({
      jurnal: { getList: () => listOf([{ id: 'j1', created: '2026-11-30T10:00:00.000Z' }]) },
    })

    const journal = useJournalStore()
    await journal.fetchJournals()
    await journal.fetchJournals({ filter: 'siswa="user1" && isDraft=true' })

    expect(fake.calls.getList[1][3]).toMatchObject({
      filter: 'siswa="user1" && isDraft=true',
    })
  })

  it('mengambil jumlah total dan jumlah jurnal belum valid', async () => {
    const fake = createFakeWithAuth({
      jurnal: {
        getList: (_page: number, _perPage: number, options: any) => {
          if (options.filter.includes('isValid=false')) return listOf([], 1, 1)
          return { ...listOf([], 1, 1), totalItems: 7 }
        },
      },
    })

    const journal = useJournalStore()
    const counts = await journal.fetchJournalCounts()

    expect(counts).toEqual({ total: 7, notValid: 0 })
    expect(journal.stats.total).toBe(7)
    expect(journal.stats.notValid).toBe(0)
    expect(fake.calls.getList).toHaveLength(2)
  })

  it('mengambil jumlah draft jurnal', async () => {
    createFakeWithAuth({
      jurnal: { getList: () => ({ ...listOf([], 1, 1), totalItems: 3 }) },
    })

    const journal = useJournalStore()

    expect(await journal.fetchDraftCount()).toBe(3)
  })

  it('mengambil jumlah komentar yang belum dibuka', async () => {
    createFakeWithAuth({
      jurnal_komentar: { getList: () => ({ ...listOf([], 1, 1), totalItems: 2 }) },
    })

    const journal = useJournalStore()

    expect(await journal.fetchUnreadCommentCount()).toBe(2)
    expect(journal.unreadCommentCount).toBe(2)
  })

  it('menghitung prosentase aktivitas dan mempertahankan total jurnal', async () => {
    createFakeWithAuth({
      jurnal: {
        getList: (_page: number, _perPage: number, options: any) => {
          if (options.filter.includes('elemen.elemen!="Lain-lain"')) {
            return { ...listOf([], 1, 1), totalItems: 9 }
          }
          if (options.filter.includes('isValid=true')) {
            return { ...listOf([], 1, 1), totalItems: 10 }
          }
          return { ...listOf([], 1, 1), totalItems: 10 }
        },
      },
    })

    const journal = useJournalStore()
    journal.stats.total = 10
    journal.stats.notValid = 4

    const stats = await journal.fetchStats()

    expect(stats.percentage).toBe(90)
    expect(stats.description).toBe('Aktivitasmu Sesuai')
    expect(stats.total).toBe(10)
    expect(stats.notValid).toBe(4)
  })

  it('mendeteksi jurnal yang dibuat hari ini', async () => {
    createFakeWithAuth({
      jurnal: { getFirstListItem: () => ({ id: 'j1', created: new Date().toISOString() }) },
    })

    const journal = useJournalStore()

    expect(await journal.fetchTodayStatus()).toBe(true)
    expect(journal.hasPostedToday).toBe(true)
  })

  it('menganggap belum ada jurnal hari ini jika data tidak ditemukan', async () => {
    createFakeWithAuth()

    const journal = useJournalStore()

    expect(await journal.fetchTodayStatus()).toBe(false)
    expect(journal.hasPostedToday).toBe(false)
  })

  it('menandai pratinjau komentar sudah dibuka', async () => {
    const fake = createFakeWithAuth({
      jurnal_komentar: {
        getList: () => listOf([{ id: 'c1', idJurnal: 'j1', komentar: 'Bagus', created: '2026-11-30T10:00:00.000Z' }]),
        update: () => ({ id: 'c1', idJurnal: 'j1', komentar: 'Bagus', isOpen: true, created: '2026-11-30T10:00:00.000Z' }),
      },
    })

    const journal = useJournalStore()
    const preview = await journal.fetchCommentPreview({ id: 'j1' } as any)

    expect(preview?.komentar).toBe('Bagus')
    expect(preview?.created).not.toBe('2026-11-30T10:00:00.000Z')
    expect(fake.calls.update[0]).toEqual(['jurnal_komentar', 'c1', { isOpen: true }])
  })

  it('mengembalikan null jika jurnal belum punya komentar', async () => {
    createFakeWithAuth({
      jurnal_komentar: { getList: () => listOf([]) },
    })

    const journal = useJournalStore()

    expect(await journal.fetchCommentPreview({ id: 'j1' } as any)).toBeNull()
  })

  it('menginvalidasi cache setelah membuat jurnal', async () => {
    const fake = createFakeWithAuth({
      jurnal: {
        getList: () => listOf([{ id: 'j1', created: '2026-11-30T10:00:00.000Z' }]),
        create: () => ({ id: 'j2' }),
      },
    })

    const journal = useJournalStore()
    await journal.fetchJournals()
    await journal.createJournal({ deskripsi: 'Baru' })
    await journal.fetchJournals()

    expect(fake.calls.getList).toHaveLength(2)
    expect(fake.calls.create[0]).toEqual(['jurnal', { deskripsi: 'Baru' }])
  })

  it('menambah halaman jurnal berikutnya', async () => {
    let page = 1
    const fake = createFakeWithAuth({
      jurnal: {
        getList: (requestedPage: number) => {
          page = requestedPage
          return {
            ...listOf([{ id: `j${requestedPage}`, created: '2026-11-30T10:00:00.000Z' }], requestedPage, 30),
            totalItems: 2,
            totalPages: 2,
          }
        },
      },
    })

    const journal = useJournalStore()
    await journal.fetchJournals()
    const result = await journal.loadMore()

    expect(page).toBe(2)
    expect(result.items).toHaveLength(2)
    expect(result.page).toBe(2)
    expect(fake.calls.getList[1][0]).toBe('jurnal')
  })

  it('mengosongkan state jurnal', async () => {
    createFakeWithAuth({
      jurnal: { getList: () => listOf([{ id: 'j1', created: '2026-11-30T10:00:00.000Z' }]) },
    })

    const journal = useJournalStore()
    await journal.fetchJournals()
    journal.reset()

    expect(journal.journals.items).toEqual([])
    expect(journal.journals.totalItems).toBe(0)
    expect(journal.stats.total).toBe(0)
  })

  it('mengembalikan state kosong untuk user yang belum login', async () => {
    const fake = createFakePocketBase()
    fake.authStore.isValid = false
    setPocketBaseClient(fake as any)

    const journal = useJournalStore()

    expect((await journal.fetchJournals()).items).toEqual([])
    expect(await journal.fetchDraftCount()).toBe(0)
    expect(await journal.fetchTodayStatus()).toBe(false)
    expect(fake.calls.getList).toHaveLength(0)
  })
})
