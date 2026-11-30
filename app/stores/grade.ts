import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { usePocketBaseClient } from '~/composables/pocketBaseClient'
import { useReferenceStore } from '~/stores/reference'
import { CACHE_TTL, createCacheKey, isFresh } from '~/utils/cache'
import { isNotFound } from '~/utils/errors'
import type { Grade, MappingFlags } from '~/types/entities'

// Menyimpan data nilai dan status pemetaan yang dibutuhkan halaman nilai.
export const useGradeStore = defineStore('grade', () => {
  const client = usePocketBaseClient()
  const reference = useReferenceStore()

  const certificatesByStudent = reactive<Record<string, Grade | null>>({})
  const mappingFlagsByStudent = reactive<Record<string, MappingFlags>>({})
  const loadedAt = reactive<Record<string, number>>({})
  const inFlight = new Map<string, Promise<unknown>>()

  // Menjalankan satu request saja untuk key yang sama pada waktu bersamaan.
  function runOnce<T>(key: string, loader: () => Promise<T>): Promise<T> {
    const existing = inFlight.get(key)

    if (existing) return existing as Promise<T>

    const promise = loader().finally(() => inFlight.delete(key))
    inFlight.set(key, promise)

    return promise
  }

  // Mengambil data nilai berdasarkan ID siswa, mengembalikan null jika belum ada.
  async function fetchCertificate(
    studentId: string,
    options: { force?: boolean } = {},
  ): Promise<Grade | null> {
    const key = createCacheKey('gradeCertificate', studentId)
    const isCached = key in loadedAt

    if (!options.force && isCached && isFresh(loadedAt[key], CACHE_TTL.grade)) {
      return certificatesByStudent[studentId] ?? null
    }

    return runOnce(key, async () => {
      try {
        const response = await client.collection('nilai').getFirstListItem<Grade>(
          `siswa='${studentId}'`,
          { expand: 'iduka, siswa' },
        )

        certificatesByStudent[studentId] = response
        loadedAt[key] = Date.now()

        return response
      } catch (error) {
        if (!isNotFound(error)) throw error

        certificatesByStudent[studentId] = null
        loadedAt[key] = Date.now()

        return null
      }
    })
  }

  // Mengambil status pemetaan IDUKA dan guru pembimbing untuk halaman nilai.
  async function fetchMappingFlags(
    studentId: string,
    options: { force?: boolean } = {},
  ): Promise<MappingFlags> {
    const key = createCacheKey('gradeMappingFlags', studentId)

    if (
      !options.force &&
      mappingFlagsByStudent[studentId] &&
      isFresh(loadedAt[key] ?? 0, CACHE_TTL.grade)
    ) {
      return mappingFlagsByStudent[studentId]
    }

    return runOnce(key, async () => {
      const flags = await reference.fetchMappingFlags(studentId, { force: options.force })

      mappingFlagsByStudent[studentId] = flags
      loadedAt[key] = Date.now()

      return flags
    })
  }

  // Membuat data nilai baru lalu memperbarui cache nilai siswa terkait.
  async function createGrade(payload: Record<string, unknown>): Promise<Grade> {
    const response = await client.collection('nilai').create<Grade>(payload)
    patchCertificate(response)

    return response
  }

  // Memperbarui data nilai lalu memperbarui cache nilai siswa terkait.
  async function updateGrade(id: string, payload: Record<string, unknown>): Promise<Grade> {
    const response = await client.collection('nilai').update<Grade>(id, payload)
    patchCertificate(response)

    return response
  }

  // Menyimpan hasil terbaru nilai ke cache agar halaman tidak kehilangan data.
  function patchCertificate(grade: Grade): void {
    const studentId = String(grade.siswa ?? '')
    if (!studentId) return

    certificatesByStudent[studentId] = grade
    loadedAt[createCacheKey('gradeCertificate', studentId)] = Date.now()
  }

  // Menghapus cache nilai milik satu siswa.
  function invalidateCertificate(studentId: string): void {
    if (studentId) delete certificatesByStudent[studentId]

    for (const key of Object.keys(loadedAt)) {
      if (key.startsWith(createCacheKey('gradeCertificate', studentId))) delete loadedAt[key]
    }
  }

  // Menyegarkan nilai hanya jika data tersebut sudah pernah dimuat.
  async function refreshLoadedSlices(studentId: string): Promise<void> {
    if (createCacheKey('gradeCertificate', studentId) in loadedAt) {
      await fetchCertificate(studentId, { force: true })
    }
  }

  // Mengosongkan semua state nilai.
  function reset(): void {
    for (const key of Object.keys(certificatesByStudent)) delete certificatesByStudent[key]
    for (const key of Object.keys(mappingFlagsByStudent)) delete mappingFlagsByStudent[key]
    for (const key of Object.keys(loadedAt)) delete loadedAt[key]

    inFlight.clear()
  }

  return {
    certificatesByStudent,
    mappingFlagsByStudent,
    fetchCertificate,
    fetchMappingFlags,
    createGrade,
    updateGrade,
    patchCertificate,
    invalidateCertificate,
    refreshLoadedSlices,
    reset,
  }
})
