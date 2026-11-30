import { ref } from 'vue'
import { defineStore } from 'pinia'
import { usePocketBaseClient } from '~/composables/pocketBaseClient'
import { useAuthStore } from '~/stores/auth'
import { useDashboardStore } from '~/stores/dashboard'
import { useGradeStore } from '~/stores/grade'
import { useJournalStore } from '~/stores/journal'
import { useProjectStore } from '~/stores/project'
import { useReferenceStore } from '~/stores/reference'
import type { RealtimeEvent, Student } from '~/types/entities'

// Menyimpan satu set subscription PocketBase agar tidak dibuat berulang.
export const useRealtimeStore = defineStore('realtime', () => {
  const client = usePocketBaseClient()
  const auth = useAuthStore()
  const journal = useJournalStore()
  const reference = useReferenceStore()
  const dashboard = useDashboardStore()
  const grade = useGradeStore()
  const project = useProjectStore()

  const started = ref(false)
  const currentUserId = ref('')
  const unsubscribers: Array<() => Promise<void>> = []
  const timers: Record<string, ReturnType<typeof setTimeout>> = {}

  // Menjalankan tugas setelah jeda agar beberapa event berdekatan hanya memicu satu refresh.
  function schedule(key: string, task: () => Promise<void>, delay = 250): void {
    if (timers[key]) clearTimeout(timers[key])

    timers[key] = setTimeout(() => {
      delete timers[key]
      task().catch((error) => console.error('Realtime refresh failed:', error))
    }, delay)
  }

  // Mendaftarkan subscription untuk satu collection.
  async function subscribeCollection(
    collection: string,
    handler: (event: RealtimeEvent<Record<string, any>>) => void,
  ): Promise<void> {
    const unsubscribe = await client.collection(collection).subscribe('*', handler)
    unsubscribers.push(unsubscribe)
  }

  // Memulai semua subscription realtime untuk user aktif.
  async function start(userId: string): Promise<void> {
    if (started.value && currentUserId.value === userId) return
    if (started.value) await stop()

    currentUserId.value = userId
    started.value = true

    try {
      await subscribeCollection('jurnal', (event) => {
        if (event.action !== 'create' && event.action !== 'update') return
        schedule('journal', () => journal.refreshLoadedSlices())
      })

      await subscribeCollection('jurnal_komentar', (event) => {
        if (event.action !== 'create' && event.action !== 'update') return
        schedule('journalComment', () => journal.refreshCommentSlices())
      })

      await subscribeCollection('siswa', (event) => {
        if (event.action !== 'update') return

        const record = event.record as unknown as Student
        reference.patchStudent(record)
        dashboard.patchStudent(record)
      })

      await subscribeCollection('pemetaan', (event) => {
        if (event.action !== 'create' && event.action !== 'update') return

        reference.invalidateMappings()

        const studentId = auth.user?.siswa
        if (studentId) schedule('mapping', () => dashboard.refreshDashboard(userId, studentId))
      })

      await subscribeCollection('nilai', (event) => {
        if (event.action !== 'update') return

        const studentId = auth.user?.siswa
        if (studentId) schedule('grade', () => grade.refreshLoadedSlices(studentId))
      })

      await subscribeCollection('proyek', (event) => {
        if (event.action !== 'create' && event.action !== 'update') return

        const studentId = auth.user?.siswa
        if (studentId) schedule('project', () => project.refreshLoadedSlices(studentId))
      })
    } catch (error) {
      console.error('Failed to start realtime subscriptions:', error)
      await stop()
    }
  }

  // Menghentikan semua subscription dan timer realtime.
  async function stop(): Promise<void> {
    for (const key of Object.keys(timers)) {
      clearTimeout(timers[key])
      delete timers[key]
    }

    const tasks = unsubscribers.splice(0)
    await Promise.allSettled(tasks.map((unsubscribe) => unsubscribe()))

    started.value = false
    currentUserId.value = ''
  }

  // Mengosongkan state realtime.
  function reset(): void {
    void stop()
  }

  return { started, start, stop, reset }
})
