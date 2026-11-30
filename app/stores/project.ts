import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { usePocketBaseClient } from '~/composables/pocketBaseClient'
import { useReferenceStore } from '~/stores/reference'
import { CACHE_TTL, createCacheKey, isFresh } from '~/utils/cache'
import { isNotFound } from '~/utils/errors'
import type { MappingFlags, Project } from '~/types/entities'

// Menyimpan data proyek dan status pemetaan yang dibutuhkan halaman proyek.
export const useProjectStore = defineStore('project', () => {
  const client = usePocketBaseClient()
  const reference = useReferenceStore()

  const projectsByStudent = reactive<Record<string, Project | null>>({})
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

  // Mengambil data proyek berdasarkan ID siswa, mengembalikan null jika belum ada.
  async function fetchProject(
    studentId: string,
    options: { force?: boolean } = {},
  ): Promise<Project | null> {
    const key = createCacheKey('project', studentId)
    const isCached = key in loadedAt

    if (!options.force && isCached && isFresh(loadedAt[key], CACHE_TTL.project)) {
      return projectsByStudent[studentId] ?? null
    }

    return runOnce(key, async () => {
      try {
        const response = await client.collection('proyek').getFirstListItem<Project>(
          `siswa='${studentId}'`,
          { expand: 'program_keahlian, siswa' },
        )

        projectsByStudent[studentId] = response
        loadedAt[key] = Date.now()

        return response
      } catch (error) {
        if (!isNotFound(error)) throw error

        projectsByStudent[studentId] = null
        loadedAt[key] = Date.now()

        return null
      }
    })
  }

  // Mengambil status pemetaan IDUKA dan guru pembimbing untuk halaman proyek.
  async function fetchMappingFlags(
    studentId: string,
    options: { force?: boolean } = {},
  ): Promise<MappingFlags> {
    const key = createCacheKey('projectMappingFlags', studentId)

    if (
      !options.force &&
      mappingFlagsByStudent[studentId] &&
      isFresh(loadedAt[key] ?? 0, CACHE_TTL.project)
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

  // Membuat proyek baru lalu menginvalidasi cache proyek.
  async function createProject(payload: Record<string, unknown>): Promise<Project> {
    const response = await client.collection('proyek').create<Project>(payload)
    invalidateProject(String(payload.siswa ?? ''))

    return response
  }

  // Memperbarui proyek lalu menginvalidasi cache proyek.
  async function updateProject(id: string, payload: Record<string, unknown>): Promise<Project> {
    const response = await client.collection('proyek').update<Project>(id, payload)
    invalidateProject(String(payload.siswa ?? ''))

    return response
  }

  // Menghapus cache proyek milik satu siswa.
  function invalidateProject(studentId: string): void {
    if (studentId) delete projectsByStudent[studentId]

    for (const key of Object.keys(loadedAt)) {
      if (key.startsWith(createCacheKey('project', studentId))) delete loadedAt[key]
    }
  }

  // Menyegarkan proyek hanya jika data tersebut sudah pernah dimuat.
  async function refreshLoadedSlices(studentId: string): Promise<void> {
    if (createCacheKey('project', studentId) in loadedAt) {
      await fetchProject(studentId, { force: true })
    }
  }

  // Mengosongkan semua state proyek.
  function reset(): void {
    for (const key of Object.keys(projectsByStudent)) delete projectsByStudent[key]
    for (const key of Object.keys(mappingFlagsByStudent)) delete mappingFlagsByStudent[key]
    for (const key of Object.keys(loadedAt)) delete loadedAt[key]

    inFlight.clear()
  }

  return {
    projectsByStudent,
    mappingFlagsByStudent,
    fetchProject,
    fetchMappingFlags,
    createProject,
    updateProject,
    invalidateProject,
    refreshLoadedSlices,
    reset,
  }
})
