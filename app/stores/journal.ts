import { reactive, ref } from 'vue'
import { defineStore } from 'pinia'
import { usePocketBaseClient } from '~/composables/pocketBaseClient'
import { useAuthStore } from '~/stores/auth'
import { CACHE_TTL, createCacheKey, isFresh } from '~/utils/cache'
import { formatDateLong, formatDateTime } from '~/utils/date'
import { isNotFound } from '~/utils/errors'
import type { Journal, JournalComment, JournalStats, ListResponse } from '~/types/entities'

// Membuat daftar jurnal kosong dengan bentuk respons PocketBase.
function createEmptyJournalList(): ListResponse<Journal> {
  return {
    items: [],
    page: 1,
    perPage: 30,
    totalItems: 0,
    totalPages: 0,
  }
}

// Membuat statistik jurnal awal.
function createEmptyStats(): JournalStats {
  return {
    total: 0,
    notValid: 0,
    corresponding: 0,
    notCorresponding: 0,
    percentage: 0,
    description: '',
  }
}

// Menyimpan daftar jurnal, statistik, dan notifikasi jurnal.
export const useJournalStore = defineStore('journal', () => {
  const client = usePocketBaseClient()
  const auth = useAuthStore()

  const journals = ref<ListResponse<Journal>>(createEmptyJournalList())
  const draftCount = ref(0)
  const unreadCommentCount = ref(0)
  const notValidCount = ref(0)
  const stats = ref<JournalStats>(createEmptyStats())
  const hasPostedToday = ref(false)
  const commentPreview = ref<JournalComment | null>(null)
  const currentFilter = ref('')
  const loadedAt = reactive<Record<string, number>>({})
  const inFlight = new Map<string, Promise<unknown>>()
  const perPage = 30

  // Menjalankan satu request saja untuk key yang sama pada waktu bersamaan.
  function runOnce<T>(key: string, loader: () => Promise<T>): Promise<T> {
    const existing = inFlight.get(key)

    if (existing) return existing as Promise<T>

    const promise = loader().finally(() => inFlight.delete(key))
    inFlight.set(key, promise)

    return promise
  }

  // Mengambil ID user yang sedang login.
  function getUserId(): string {
    return auth.user?.id ?? ''
  }

  // Membuat filter jurnal milik user yang sedang login.
  function buildFilter(filter?: string): string {
    return filter || `siswa="${getUserId()}"`
  }

  // Memformat daftar jurnal agar tanggal langsung tampil dalam bahasa Indonesia.
  function formatJournals(items: Journal[]): Journal[] {
    return items.map((journal) => ({
      ...journal,
      created: journal.created ? formatDateTime(journal.created) : journal.created,
    }))
  }

  // Mengambil halaman pertama daftar jurnal.
  async function fetchJournals(options: { force?: boolean; filter?: string } = {}): Promise<ListResponse<Journal>> {
    const userId = getUserId()
    if (!userId) return journals.value

    const filter = buildFilter(options.filter)
    const key = createCacheKey('journals', userId, filter)
    const filterChanged = currentFilter.value !== filter

    if (filterChanged) {
      currentFilter.value = filter
      journals.value = createEmptyJournalList()

      const journalPrefix = createCacheKey('journals', userId)
      const morePrefix = createCacheKey('journalsMore', userId)

      for (const loadedKey of Object.keys(loadedAt)) {
        if (loadedKey.startsWith(journalPrefix) || loadedKey.startsWith(morePrefix)) {
          delete loadedAt[loadedKey]
        }
      }
    }

    if (!options.force && !filterChanged && isFresh(loadedAt[key] ?? 0, CACHE_TTL.journal)) {
      return journals.value
    }

    return runOnce(key, async () => {
      const response = await client.collection('jurnal').getList<Journal>(1, perPage, {
        filter,
        expand: 'iduka, pembimbing, siswa.siswa, elemen',
        sort: '-isDraft, isValid, -created',
      })

      notValidCount.value = response.items.filter((journal) => !journal.isValid).length
      journals.value = {
        ...response,
        items: formatJournals(response.items),
      }
      loadedAt[key] = Date.now()

      return journals.value
    })
  }

  // Menambah halaman jurnal berikutnya ke daftar yang sudah tampil.
  async function loadMore(options: { force?: boolean } = {}): Promise<ListResponse<Journal>> {
    const userId = getUserId()
    if (!userId) return journals.value

    const nextPage = journals.value.page + 1
    const filter = buildFilter(currentFilter.value)
    const key = createCacheKey('journalsMore', userId, filter, nextPage)

    if (!options.force && isFresh(loadedAt[key] ?? 0, CACHE_TTL.journal)) {
      return journals.value
    }

    return runOnce(key, async () => {
      const response = await client.collection('jurnal').getList<Journal>(nextPage, perPage, {
        filter,
        expand: 'iduka, pembimbing, siswa.siswa, elemen',
        sort: 'isValid, -created',
      })

      journals.value = {
        ...journals.value,
        page: response.page,
        perPage: response.perPage,
        totalItems: response.totalItems,
        totalPages: response.totalPages,
        items: journals.value.items.concat(formatJournals(response.items)),
      }
      loadedAt[key] = Date.now()

      return journals.value
    })
  }

  // Mengambil jumlah total jurnal dan jurnal yang belum divalidasi.
  async function fetchJournalCounts(options: { force?: boolean } = {}): Promise<{ total: number; notValid: number }> {
    const userId = getUserId()
    if (!userId) return { total: 0, notValid: 0 }

    const key = createCacheKey('journalCounts', userId)

    if (!options.force && isFresh(loadedAt[key] ?? 0, CACHE_TTL.journal)) {
      return {
        total: stats.value.total,
        notValid: stats.value.notValid,
      }
    }

    return runOnce(key, async () => {
      const [allJournals, invalidJournals] = await Promise.all([
        client.collection('jurnal').getList<Journal>(1, 1, {
          filter: `siswa="${userId}"`,
          fields: 'id',
        }),
        client.collection('jurnal').getList<Journal>(1, 1, {
          filter: `siswa="${userId}" && isValid=false`,
          fields: 'id',
        }),
      ])

      stats.value = {
        ...stats.value,
        total: allJournals.totalItems,
        notValid: invalidJournals.totalItems,
      }
      loadedAt[key] = Date.now()

      return {
        total: allJournals.totalItems,
        notValid: invalidJournals.totalItems,
      }
    })
  }

  // Mengambil jumlah draft jurnal milik user.
  async function fetchDraftCount(options: { force?: boolean } = {}): Promise<number> {
    const userId = getUserId()
    if (!userId) return 0

    const key = createCacheKey('journalDrafts', userId)

    if (!options.force && isFresh(loadedAt[key] ?? 0, CACHE_TTL.journal)) {
      return draftCount.value
    }

    return runOnce(key, async () => {
      const response = await client.collection('jurnal').getList<Journal>(1, 1, {
        filter: `siswa="${userId}" && isDraft=true`,
        fields: 'id',
      })

      draftCount.value = response.totalItems
      loadedAt[key] = Date.now()

      return draftCount.value
    })
  }

  // Mengambil jumlah komentar jurnal yang belum dibuka.
  async function fetchUnreadCommentCount(options: { force?: boolean } = {}): Promise<number> {
    const userId = getUserId()
    if (!userId) return 0

    const key = createCacheKey('journalUnreadComments', userId)

    if (!options.force && isFresh(loadedAt[key] ?? 0, CACHE_TTL.journal)) {
      return unreadCommentCount.value
    }

    return runOnce(key, async () => {
      const response = await client.collection('jurnal_komentar').getList<JournalComment>(1, 1, {
        filter: `idJurnal.siswa.id="${userId}" && isOpen=false`,
      })

      unreadCommentCount.value = response.totalItems
      loadedAt[key] = Date.now()

      return unreadCommentCount.value
    })
  }

  // Mengambil jumlah draft dan komentar belum dibaca sekaligus.
  async function fetchNotificationCounts(options: { force?: boolean } = {}): Promise<void> {
    await Promise.all([
      fetchDraftCount(options),
      fetchUnreadCommentCount(options),
    ])
  }

  // Mengambil statistik kesesuaian aktivitas jurnal.
  async function fetchStats(options: { force?: boolean } = {}): Promise<JournalStats> {
    const userId = getUserId()
    if (!userId) return stats.value

    const key = createCacheKey('journalStats', userId)

    if (!options.force && isFresh(loadedAt[key] ?? 0, CACHE_TTL.journal)) {
      return stats.value
    }

    return runOnce(key, async () => {
      const [corresponding, notCorresponding, validJournals] = await Promise.all([
        client.collection('jurnal').getList<Journal>(1, 1, {
          filter: `siswa="${userId}" && elemen.elemen!="Lain-lain" && isValid=true && isDraft=false`,
        }),
        client.collection('jurnal').getList<Journal>(1, 1, {
          filter: `siswa="${userId}" && elemen.elemen="Lain-lain" && isValid=true && isDraft=false`,
        }),
        client.collection('jurnal').getList<Journal>(1, 1, {
          filter: `siswa="${userId}" && isValid=true && isDraft=false`,
        }),
      ])

      const percentage = Math.round(
        (corresponding.totalItems / validJournals.totalItems) * 100 || 0,
      )

      let description = 'Aktivitasmu Kurang Sesuai'
      if (percentage >= 95) description = 'Aktivitasmu Sangat Sesuai'
      else if (percentage > 89) description = 'Aktivitasmu Sesuai'
      else if (percentage > 79) description = 'Aktivitasmu Cukup Sesuai'

      stats.value = {
        ...stats.value,
        corresponding: corresponding.totalItems,
        notCorresponding: notCorresponding.totalItems,
        percentage,
        description,
      }
      loadedAt[key] = Date.now()

      return stats.value
    })
  }

  // Memeriksa apakah user sudah membuat jurnal hari ini.
  async function fetchTodayStatus(options: { force?: boolean } = {}): Promise<boolean> {
    const userId = getUserId()
    if (!userId) return false

    const key = createCacheKey('journalToday', userId)

    if (!options.force && isFresh(loadedAt[key] ?? 0, CACHE_TTL.journal)) {
      return hasPostedToday.value
    }

    return runOnce(key, async () => {
      try {
        const response = await client
          .collection('jurnal')
          .getFirstListItem<Journal>(`siswa="${userId}"`, { sort: '-created' })

        hasPostedToday.value = Boolean(
          response.created && formatDateLong(response.created) === formatDateLong(new Date()),
        )
      } catch (error) {
        if (!isNotFound(error)) throw error

        hasPostedToday.value = false
      }

      loadedAt[key] = Date.now()

      return hasPostedToday.value
    })
  }

  // Mengambil pratinjau komentar pertama sebuah jurnal dan menandainya sudah dibuka.
  async function fetchCommentPreview(
    journal: Journal,
    options: { force?: boolean } = {},
  ): Promise<JournalComment | null> {
    const key = createCacheKey('journalCommentPreview', journal.id)

    if (!options.force && commentPreview.value?.idJurnal === journal.id && isFresh(loadedAt[key] ?? 0, CACHE_TTL.journal)) {
      return commentPreview.value
    }

    return runOnce(key, async () => {
      const response = await client.collection('jurnal_komentar').getList<JournalComment>(1, 1, {
        filter: `idJurnal="${journal.id}"`,
      })

      const preview = response.items[0] ?? null

      if (!preview) {
        commentPreview.value = null
        loadedAt[key] = Date.now()
        return null
      }

      const updated = await client.collection('jurnal_komentar').update<JournalComment>(preview.id, {
        isOpen: true,
      })

      commentPreview.value = {
        ...updated,
        created: updated.created ? formatDateTime(updated.created) : updated.created,
      }
      loadedAt[key] = Date.now()

      return commentPreview.value
    })
  }

  // Membuat jurnal baru lalu menginvalidasi cache terkait.
  async function createJournal(payload: Record<string, unknown>): Promise<Journal> {
    const response = await client.collection('jurnal').create<Journal>(payload)
    invalidateAfterMutation()

    return response
  }

  // Memperbarui jurnal lalu menginvalidasi cache terkait.
  async function updateJournal(id: string, payload: Record<string, unknown>): Promise<Journal> {
    const response = await client.collection('jurnal').update<Journal>(id, payload)
    invalidateAfterMutation()

    return response
  }

  // Menghapus timestamp cache setelah jurnal berubah.
  function invalidateAfterMutation(): void {
    const userId = getUserId()
    const prefixes = [
      createCacheKey('journals', userId),
      createCacheKey('journalsMore', userId),
      createCacheKey('journalCounts', userId),
      createCacheKey('journalDrafts', userId),
      createCacheKey('journalUnreadComments', userId),
      createCacheKey('journalStats', userId),
      createCacheKey('journalToday', userId),
    ]

    for (const key of Object.keys(loadedAt)) {
      if (prefixes.some((prefix) => key.startsWith(prefix))) delete loadedAt[key]
    }
    delete loadedAt[createCacheKey('journalUnreadComments', userId)]
  }

  // Memperbarui hanya data jurnal yang sudah pernah dimuat.
  async function refreshLoadedSlices(): Promise<void> {
    const tasks: Promise<unknown>[] = []
    const userId = getUserId()

    if (loadedAt[createCacheKey('journals', userId, currentFilter.value)]) {
      tasks.push(fetchJournals({ force: true }))
    }
    if (loadedAt[createCacheKey('journalCounts', userId)]) tasks.push(fetchJournalCounts({ force: true }))
    if (loadedAt[createCacheKey('journalDrafts', userId)]) tasks.push(fetchDraftCount({ force: true }))
    if (loadedAt[createCacheKey('journalUnreadComments', userId)]) {
      tasks.push(fetchUnreadCommentCount({ force: true }))
    }
    if (loadedAt[createCacheKey('journalStats', userId)]) tasks.push(fetchStats({ force: true }))
    if (loadedAt[createCacheKey('journalToday', userId)]) tasks.push(fetchTodayStatus({ force: true }))

    await Promise.all(tasks)
  }

  // Menyegarkan jumlah komentar yang belum dibaca jika sudah pernah dimuat.
  async function refreshCommentSlices(): Promise<void> {
    const userId = getUserId()
    if (loadedAt[createCacheKey('journalUnreadComments', userId)]) {
      await fetchUnreadCommentCount({ force: true })
    }
  }

  // Mengosongkan semua state jurnal.
  function reset(): void {
    journals.value = createEmptyJournalList()
    draftCount.value = 0
    unreadCommentCount.value = 0
    notValidCount.value = 0
    stats.value = createEmptyStats()
    hasPostedToday.value = false
    commentPreview.value = null
    currentFilter.value = ''
    inFlight.clear()

    for (const key of Object.keys(loadedAt)) delete loadedAt[key]
  }

  return {
    journals,
    draftCount,
    unreadCommentCount,
    notValidCount,
    stats,
    hasPostedToday,
    commentPreview,
    fetchJournals,
    loadMore,
    fetchJournalCounts,
    fetchDraftCount,
    fetchUnreadCommentCount,
    fetchNotificationCounts,
    fetchStats,
    fetchTodayStatus,
    fetchCommentPreview,
    createJournal,
    updateJournal,
    refreshLoadedSlices,
    refreshCommentSlices,
    invalidateAfterMutation,
    reset,
  }
})
