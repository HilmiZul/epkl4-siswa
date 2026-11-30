import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { usePocketBaseClient } from '~/composables/pocketBaseClient'
import { CACHE_TTL, createCacheKey, isFresh } from '~/utils/cache'
import { isNotFound } from '~/utils/errors'
import type {
  Element,
  Iduka,
  ListResponse,
  Mapping,
  MappingFlags,
  Student,
  StudentUser,
  TeacherMapping,
} from '~/types/entities'

// Menyimpan data referensi yang dipakai banyak halaman agar tidak di-fetch berulang.
export const useReferenceStore = defineStore('reference', () => {
  const client = usePocketBaseClient()

  const elementsByProgram = reactive<Record<string, Element[]>>({})
  const studentsById = reactive<Record<string, Student>>({})
  const studentUsersById = reactive<Record<string, StudentUser>>({})
  const mappingsByStudent = reactive<Record<string, ListResponse<Mapping>>>({})
  const teacherMappingsByTeacher = reactive<Record<string, TeacherMapping | null>>({})
  const idukasById = reactive<Record<string, Iduka>>({})
  const peersByIduka = reactive<Record<string, Mapping[]>>({})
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

  // Mengambil elemen CP berdasarkan program keahlian.
  async function fetchElements(programId: string, options: { force?: boolean } = {}): Promise<Element[]> {
    const key = createCacheKey('elements', programId)
    const isCached = elementsByProgram[programId] !== undefined

    if (!options.force && isCached && isFresh(loadedAt[key] ?? 0, CACHE_TTL.elements)) {
      return elementsByProgram[programId]
    }

    return runOnce(key, async () => {
      const response = await client.collection('elemen_cp').getFullList<Element>({
        filter: `program_keahlian='${programId}'`,
        sort: 'created',
      })

      elementsByProgram[programId] = response
      loadedAt[key] = Date.now()

      return response
    })
  }

  // Mengambil data siswa berdasarkan ID siswa.
  async function fetchStudent(studentId: string, options: { force?: boolean } = {}): Promise<Student> {
    const key = createCacheKey('student', studentId)

    if (!options.force && studentsById[studentId] && isFresh(loadedAt[key] ?? 0, CACHE_TTL.reference)) {
      return studentsById[studentId]
    }

    return runOnce(key, async () => {
      const response = await client.collection('siswa').getOne<Student>(studentId, {
        expand: 'program_keahlian, guru_pembimbing',
      })

      studentsById[studentId] = response
      loadedAt[key] = Date.now()

      return response
    })
  }

  // Mengambil akun peserta berdasarkan ID user autentikasi.
  async function fetchStudentUser(userId: string, options: { force?: boolean } = {}): Promise<StudentUser> {
    const key = createCacheKey('studentUser', userId)

    if (!options.force && studentUsersById[userId] && isFresh(loadedAt[key] ?? 0, CACHE_TTL.reference)) {
      return studentUsersById[userId]
    }

    return runOnce(key, async () => {
      const response = await client.collection('student_users').getOne<StudentUser>(userId, {
        expand: 'siswa',
      })

      studentUsersById[userId] = response
      loadedAt[key] = Date.now()

      return response
    })
  }

  // Mengambil pemetaan siswa ke IDUKA beserta relasi yang dibutuhkan halaman.
  async function fetchStudentMapping(
    studentId: string,
    options: { force?: boolean } = {},
  ): Promise<ListResponse<Mapping>> {
    const key = createCacheKey('mapping', studentId)

    if (!options.force && mappingsByStudent[studentId] && isFresh(loadedAt[key] ?? 0, CACHE_TTL.reference)) {
      return mappingsByStudent[studentId]
    }

    return runOnce(key, async () => {
      const response = await client.collection('pemetaan').getList<Mapping>(1, 1, {
        filter: `siswa="${studentId}"`,
        expand: 'iduka, iduka.pembimbing_sekolah, program_keahlian, siswa',
      })

      mappingsByStudent[studentId] = response
      loadedAt[key] = Date.now()

      return response
    })
  }

  // Mengambil pemetaan guru pembimbing, mengembalikan null jika belum ada.
  async function fetchTeacherMapping(
    teacherId: string | undefined,
    options: { force?: boolean } = {},
  ): Promise<TeacherMapping | null> {
    if (!teacherId) return null

    const key = createCacheKey('teacherMapping', teacherId)
    const isCached = key in loadedAt

    if (!options.force && isCached && isFresh(loadedAt[key], CACHE_TTL.reference)) {
      return teacherMappingsByTeacher[teacherId] ?? null
    }

    return runOnce(key, async () => {
      try {
        const response = await client
          .collection('pemetaan_pembimbing')
          .getFirstListItem<TeacherMapping>(`pembimbing="${teacherId}"`)

        teacherMappingsByTeacher[teacherId] = response
        loadedAt[key] = Date.now()

        return response
      } catch (error) {
        if (!isNotFound(error)) throw error

        teacherMappingsByTeacher[teacherId] = null
        loadedAt[key] = Date.now()

        return null
      }
    })
  }

  // Mengambil data IDUKA berdasarkan ID, mengembalikan null jika tidak ditemukan.
  async function fetchIduka(idukaId: string | undefined, options: { force?: boolean } = {}): Promise<Iduka | null> {
    if (!idukaId) return null

    const key = createCacheKey('iduka', idukaId)
    const isCached = key in loadedAt

    if (!options.force && isCached && isFresh(loadedAt[key], CACHE_TTL.reference)) {
      return idukasById[idukaId] ?? null
    }

    return runOnce(key, async () => {
      try {
        const response = await client.collection('iduka').getOne<Iduka>(idukaId)

        idukasById[idukaId] = response
        loadedAt[key] = Date.now()

        return response
      } catch (error) {
        if (!isNotFound(error)) throw error

        delete idukasById[idukaId]
        loadedAt[key] = Date.now()

        return null
      }
    })
  }

  // Memperbarui data IDUKA lalu menyimpannya kembali ke cache.
  async function updateIduka(
    idukaId: string,
    payload: Record<string, unknown>,
  ): Promise<Iduka> {
    const response = await client.collection('iduka').update<Iduka>(idukaId, payload)

    idukasById[idukaId] = response
    loadedAt[createCacheKey('iduka', idukaId)] = Date.now()

    return response
  }

  // Mengambil daftar teman satu IDUKA selain siswa yang sedang aktif.
  async function fetchPeers(
    idukaId: string | undefined,
    excludeStudentId: string,
    options: { force?: boolean } = {},
  ): Promise<Mapping[]> {
    if (!idukaId) return []

    const key = createCacheKey('peers', idukaId, excludeStudentId)

    if (!options.force && peersByIduka[key] && isFresh(loadedAt[key] ?? 0, CACHE_TTL.reference)) {
      return peersByIduka[key]
    }

    return runOnce(key, async () => {
      const response = await client.collection('pemetaan').getFullList<Mapping>({
        filter: `iduka='${idukaId}' && siswa!='${excludeStudentId}'`,
        expand: 'iduka, siswa',
      })

      peersByIduka[key] = response
      loadedAt[key] = Date.now()

      return response
    })
  }

  // Mengambil status kelengkapan pemetaan IDUKA dan guru pembimbing.
  async function fetchMappingFlags(
    studentId: string,
    options: { force?: boolean } = {},
  ): Promise<MappingFlags> {
    const key = createCacheKey('mappingFlags', studentId)

    if (
      !options.force &&
      mappingFlagsByStudent[studentId] &&
      isFresh(loadedAt[key] ?? 0, CACHE_TTL.reference)
    ) {
      return mappingFlagsByStudent[studentId]
    }

    return runOnce(key, async () => {
      const mapping = await fetchStudentMapping(studentId, { force: options.force })
      const firstMapping = mapping.items[0] ?? null
      let hasMappingTeacher = false

      if (firstMapping) {
        const student = await fetchStudent(studentId, { force: options.force })
        const teacherMapping = await fetchTeacherMapping(student.guru_pembimbing, {
          force: options.force,
        })

        hasMappingTeacher = Boolean(teacherMapping)
      }

      const flags: MappingFlags = {
        hasMappingIduka: Boolean(firstMapping),
        hasMappingTeacher,
      }

      mappingFlagsByStudent[studentId] = flags
      loadedAt[key] = Date.now()

      return flags
    })
  }

  // Mengambil semua data referensi yang dibutuhkan halaman jurnal.
  async function fetchJournalContext(
    userId: string,
    studentId: string,
    options: { force?: boolean } = {},
  ): Promise<{
    student: Student
    studentUser: StudentUser
    mapping: ListResponse<Mapping>
    firstMapping: Mapping | null
    peers: Mapping[]
    teacherMapping: TeacherMapping | null
  }> {
    const force = options.force ?? false
    const [student, studentUser, mapping] = await Promise.all([
      fetchStudent(studentId, { force }),
      fetchStudentUser(userId, { force }),
      fetchStudentMapping(studentId, { force }),
    ])

    const firstMapping = mapping.items[0] ?? null
    const peers = await fetchPeers(firstMapping?.iduka, studentId, { force })
    const teacherMapping = await fetchTeacherMapping(student.guru_pembimbing, { force })

    return { student, studentUser, mapping, firstMapping, peers, teacherMapping }
  }

  // Menghapus cache pemetaan agar data diperbarui setelah event realtime.
  function invalidateMappings(): void {
    for (const key of Object.keys(mappingsByStudent)) delete mappingsByStudent[key]
    for (const key of Object.keys(teacherMappingsByTeacher)) delete teacherMappingsByTeacher[key]
    for (const key of Object.keys(peersByIduka)) delete peersByIduka[key]
    for (const key of Object.keys(mappingFlagsByStudent)) delete mappingFlagsByStudent[key]

    for (const key of Object.keys(loadedAt)) {
      if (
        key.startsWith('mapping:') ||
        key.startsWith('teacherMapping:') ||
        key.startsWith('peers:') ||
        key.startsWith('mappingFlags:')
      ) {
        delete loadedAt[key]
      }
    }
  }

  // Memperbarui data siswa di cache setelah event realtime.
  function patchStudent(student: Student): void {
    if (!student?.id) return

    studentsById[student.id] = { ...studentsById[student.id], ...student }
    loadedAt[createCacheKey('student', student.id)] = Date.now()
  }

  // Mengosongkan seluruh cache data referensi.
  function reset(): void {
    for (const key of Object.keys(elementsByProgram)) delete elementsByProgram[key]
    for (const key of Object.keys(studentsById)) delete studentsById[key]
    for (const key of Object.keys(studentUsersById)) delete studentUsersById[key]
    for (const key of Object.keys(mappingsByStudent)) delete mappingsByStudent[key]
    for (const key of Object.keys(teacherMappingsByTeacher)) delete teacherMappingsByTeacher[key]
    for (const key of Object.keys(idukasById)) delete idukasById[key]
    for (const key of Object.keys(peersByIduka)) delete peersByIduka[key]
    for (const key of Object.keys(mappingFlagsByStudent)) delete mappingFlagsByStudent[key]
    for (const key of Object.keys(loadedAt)) delete loadedAt[key]

    inFlight.clear()
  }

  return {
    elementsByProgram,
    studentsById,
    studentUsersById,
    mappingsByStudent,
    teacherMappingsByTeacher,
    idukasById,
    peersByIduka,
    mappingFlagsByStudent,
    fetchElements,
    fetchStudent,
    fetchStudentUser,
    fetchStudentMapping,
    fetchTeacherMapping,
    fetchIduka,
    updateIduka,
    fetchPeers,
    fetchMappingFlags,
    fetchJournalContext,
    invalidateMappings,
    patchStudent,
    reset,
  }
})
