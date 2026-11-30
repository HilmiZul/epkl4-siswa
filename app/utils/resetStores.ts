import { useAuthStore } from '~/stores/auth'
import { useDashboardStore } from '~/stores/dashboard'
import { useGradeStore } from '~/stores/grade'
import { useJournalStore } from '~/stores/journal'
import { useMoodStore } from '~/stores/mood'
import { useProjectStore } from '~/stores/project'
import { useRealtimeStore } from '~/stores/realtime'
import { useReferenceStore } from '~/stores/reference'

// Menghentikan realtime dan mengosongkan seluruh state Pinia.
export function resetAllStores(): void {
  useRealtimeStore().reset()
  useJournalStore().reset()
  useGradeStore().reset()
  useProjectStore().reset()
  useMoodStore().reset()
  useDashboardStore().reset()
  useReferenceStore().reset()
  useAuthStore().reset()
}
