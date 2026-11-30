import { ref } from 'vue'
import { defineStore } from 'pinia'
import { usePocketBaseClient } from '~/composables/pocketBaseClient'
import { useReferenceStore } from '~/stores/reference'
import { CACHE_TTL, createCacheKey, isFresh } from '~/utils/cache'
import { formatDateTime } from '~/utils/date'
import type { ListResponse, MoodOption, Student } from '~/types/entities'

// Membuat daftar mood kosong dengan bentuk respons PocketBase.
function createEmptyMoodList(): ListResponse<Student> {
  return {
    items: [],
    page: 1,
    perPage: 40,
    totalItems: 0,
    totalPages: 0,
  }
}

// Menyimpan daftar mood peserta dan aksi perubahan mood.
export const useMoodStore = defineStore('mood', () => {
  const client = usePocketBaseClient()
  const reference = useReferenceStore()

  const moods = ref<ListResponse<Student>>(createEmptyMoodList())
  const loadedAt = ref(0)
  const moreLoadedAt = ref<Record<number, number>>({})
  const inFlight = new Map<string, Promise<unknown>>()
  const perPage = 40

  // Menjalankan satu request saja untuk key yang sama pada waktu bersamaan.
  function runOnce<T>(key: string, loader: () => Promise<T>): Promise<T> {
    const existing = inFlight.get(key)

    if (existing) return existing as Promise<T>

    const promise = loader().finally(() => inFlight.delete(key))
    inFlight.set(key, promise)

    return promise
  }

  // Memformat tanggal update mood agar tampil dalam bahasa Indonesia.
  function formatMoods(items: Student[]): Student[] {
    return items.map((student) => ({
      ...student,
      updated: student.updated ? formatDateTime(student.updated) : student.updated,
    }))
  }

  // Mengambil halaman pertama daftar mood peserta.
  async function fetchMoods(options: { force?: boolean } = {}): Promise<ListResponse<Student>> {
    if (!options.force && isFresh(loadedAt.value, CACHE_TTL.mood)) {
      return moods.value
    }

    return runOnce('moods', async () => {
      const response = await client.collection('siswa').getList<Student>(1, perPage, {
        filter: 'currentMood != null && currentMood != ""',
        sort: '-updated',
        fields: 'id,nama,currentMood,updated',
      })

      moods.value = {
        ...response,
        items: formatMoods(response.items),
      }
      loadedAt.value = Date.now()

      return moods.value
    })
  }

  // Menambah halaman mood berikutnya ke daftar yang sudah tampil.
  async function loadMore(options: { force?: boolean } = {}): Promise<ListResponse<Student>> {
    const nextPage = moods.value.page + 1

    if (!options.force && isFresh(moreLoadedAt.value[nextPage] ?? 0, CACHE_TTL.mood)) {
      return moods.value
    }

    return runOnce(createCacheKey('moodsMore', nextPage), async () => {
      const response = await client.collection('siswa').getList<Student>(nextPage, perPage, {
        filter: 'currentMood != null && currentMood != ""',
        sort: '-updated',
        fields: 'id,nama,currentMood,updated',
      })

      moods.value = {
        ...moods.value,
        page: response.page,
        perPage: response.perPage,
        totalItems: response.totalItems,
        totalPages: response.totalPages,
        items: moods.value.items.concat(formatMoods(response.items)),
      }
      moreLoadedAt.value[nextPage] = Date.now()

      return moods.value
    })
  }

  // Menyimpan mood baru milik peserta dan memperbarui cache terkait.
  async function setMood(studentId: string, mood: MoodOption): Promise<Student> {
    const response = await client.collection('siswa').update<Student>(studentId, {
      currentMood: mood,
    })

    reference.patchStudent(response)

    const index = moods.value.items.findIndex((student) => student.id === studentId)
    if (index >= 0) {
      moods.value.items[index] = {
        ...moods.value.items[index],
        ...response,
        updated: response.updated ? formatDateTime(response.updated) : response.updated,
      }
    }

    return response
  }

  // Mengosongkan semua state mood.
  function reset(): void {
    moods.value = createEmptyMoodList()
    loadedAt.value = 0
    moreLoadedAt.value = {}
    inFlight.clear()
  }

  return {
    moods,
    fetchMoods,
    loadMore,
    setMood,
    reset,
  }
})
