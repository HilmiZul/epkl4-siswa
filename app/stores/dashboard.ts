import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useMoodStore } from '~/stores/mood'
import { useReferenceStore } from '~/stores/reference'
import type { ListResponse, Mapping, MoodOption, Student } from '~/types/entities'

// Menyimpan data ringkasan yang ditampilkan pada halaman Home.
export const useDashboardStore = defineStore('dashboard', () => {
  const reference = useReferenceStore()
  const moodStore = useMoodStore()

  const student = ref<Student | null>(null)
  const mapping = ref<ListResponse<Mapping> | null>(null)
  const peers = ref<Mapping[]>([])
  const hasMapping = computed(() => Boolean(mapping.value?.items.length))
  const currentMood = computed(() => student.value?.currentMood ?? null)

  // Mengambil data siswa, pemetaan, dan teman satu IDUKA untuk halaman Home.
  async function fetchDashboard(
    userId: string,
    studentId: string,
    options: { force?: boolean } = {},
  ): Promise<void> {
    const force = options.force ?? false

    const [studentData, mappingData] = await Promise.all([
      reference.fetchStudent(studentId, { force }),
      reference.fetchStudentMapping(studentId, { force }),
    ])

    const firstMapping = mappingData.items[0] ?? null
    const peerData = await reference.fetchPeers(firstMapping?.iduka, studentId, { force })

    student.value = studentData
    mapping.value = mappingData
    peers.value = peerData
  }

  // Menyimpan mood siswa aktif lalu memperbarui data dashboard.
  async function setMood(studentId: string, selectedMood: MoodOption): Promise<void> {
    const response = await moodStore.setMood(studentId, selectedMood)

    student.value = {
      ...(student.value ?? {}),
      ...response,
    }
  }

  // Memperbarui data siswa aktif dari event realtime.
  function patchStudent(record: Student): void {
    if (student.value?.id !== record.id) return

    student.value = {
      ...student.value,
      ...record,
    }
  }

  // Menyegarkan dashboard jika data siswa sudah pernah dimuat.
  async function refreshDashboard(userId: string, studentId: string): Promise<void> {
    if (!student.value) return

    await fetchDashboard(userId, studentId, { force: true })
  }

  // Mengosongkan state dashboard.
  function reset(): void {
    student.value = null
    mapping.value = null
    peers.value = []
  }

  return {
    student,
    mapping,
    peers,
    hasMapping,
    currentMood,
    fetchDashboard,
    setMood,
    patchStudent,
    refreshDashboard,
    reset,
  }
})
