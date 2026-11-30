import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { setPocketBaseClient } from '~/composables/pocketBaseClient'
import { useDashboardStore } from '~/stores/dashboard'
import { createFakePocketBase, listOf } from './helpers/fakePocketBase'

function createFakeWithDashboard() {
  const student = {
    id: 's1',
    nama: 'Siswa',
    kelas: 'XII',
    currentMood: { name: 'good', emoji: '😊' },
  }
  const mapping = listOf([
    {
      id: 'm1',
      siswa: 's1',
      iduka: 'iduka1',
      expand: { iduka: { id: 'iduka1', nama: 'PT Contoh' } },
    },
  ], 1, 1)
  const peers = [
    { id: 'm2', iduka: 'iduka1', siswa: 's2', expand: { siswa: { id: 's2', nama: 'Teman' } } },
  ]

  const fake = createFakePocketBase({
    siswa: {
      getOne: () => student,
      update: (_id: string, payload: any) => ({
        ...student,
        currentMood: payload.currentMood,
        updated: '2026-11-30T11:00:00.000Z',
      }),
    },
    pemetaan: {
      getList: () => mapping,
      getFullList: () => peers,
    },
  })

  return { fake, student, mapping, peers }
}

describe('dashboard store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('mengambil data siswa, pemetaan, dan teman satu IDUKA', async () => {
    const { fake, student, peers } = createFakeWithDashboard()
    setPocketBaseClient(fake as any)

    const dashboard = useDashboardStore()
    await dashboard.fetchDashboard('user1', 's1')

    expect(dashboard.student).toMatchObject({ id: student.id, nama: student.nama })
    expect(dashboard.mapping?.items).toHaveLength(1)
    expect(dashboard.peers).toEqual(peers)
    expect(dashboard.hasMapping).toBe(true)
    expect(dashboard.currentMood).toEqual(student.currentMood)
  })

  it('menandai belum ada pemetaan dan tidak mengambil teman', async () => {
    const fake = createFakePocketBase({
      siswa: { getOne: () => ({ id: 's1', nama: 'Siswa' }) },
      pemetaan: {
        getList: () => listOf([], 1, 1),
        getFullList: () => [],
      },
    })
    setPocketBaseClient(fake as any)

    const dashboard = useDashboardStore()
    await dashboard.fetchDashboard('user1', 's1')

    expect(dashboard.hasMapping).toBe(false)
    expect(dashboard.peers).toEqual([])
    expect(fake.calls.getFullList).toHaveLength(0)
  })

  it('menyimpan mood dan memperbarui siswa aktif', async () => {
    const { fake } = createFakeWithDashboard()
    setPocketBaseClient(fake as any)

    const dashboard = useDashboardStore()
    await dashboard.fetchDashboard('user1', 's1')
    await dashboard.setMood('s1', { name: 'fire', emoji: '🔥' })

    expect(dashboard.student?.currentMood).toEqual({ name: 'fire', emoji: '🔥' })
    expect(fake.calls.update[0]).toEqual(['siswa', 's1', { currentMood: { name: 'fire', emoji: '🔥' } }])
  })

  it('menyegarkan dashboard hanya jika data siswa sudah dimuat', async () => {
    const { fake } = createFakeWithDashboard()
    setPocketBaseClient(fake as any)

    const dashboard = useDashboardStore()
    await dashboard.refreshDashboard('user1', 's1')
    expect(fake.calls.getOne).toHaveLength(0)

    await dashboard.fetchDashboard('user1', 's1')
    const callsAfterLoad = fake.calls.getOne.length
    await dashboard.refreshDashboard('user1', 's1')

    expect(fake.calls.getOne.length).toBeGreaterThan(callsAfterLoad)
  })

  it('mengosongkan state dashboard', async () => {
    const { fake } = createFakeWithDashboard()
    setPocketBaseClient(fake as any)

    const dashboard = useDashboardStore()
    await dashboard.fetchDashboard('user1', 's1')
    dashboard.reset()

    expect(dashboard.student).toBeNull()
    expect(dashboard.mapping).toBeNull()
    expect(dashboard.peers).toEqual([])
  })
})
