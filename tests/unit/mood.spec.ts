import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { setPocketBaseClient } from '~/composables/pocketBaseClient'
import { useMoodStore } from '~/stores/mood'
import { useReferenceStore } from '~/stores/reference'
import { createFakePocketBase, listOf } from './helpers/fakePocketBase'

describe('mood store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('mengambil daftar mood dan memformat tanggal update', async () => {
    const students = [
      { id: 's1', nama: 'Ana', currentMood: { name: 'happy', emoji: '😃' }, updated: '2026-11-30T10:00:00.000Z' },
    ]
    const fake = createFakePocketBase({
      siswa: { getList: () => listOf(students, 1, 40) },
    })
    setPocketBaseClient(fake as any)

    const mood = useMoodStore()
    const result = await mood.fetchMoods()

    expect(result.items).toHaveLength(1)
    expect(result.items[0].updated).not.toBe(students[0].updated)
    expect(fake.calls.getList[0][3]).toMatchObject({
      filter: 'currentMood != null && currentMood != ""',
      sort: '-updated',
    })
  })

  it('memakai cache daftar mood', async () => {
    const fake = createFakePocketBase({
      siswa: { getList: () => listOf([{ id: 's1', updated: '2026-11-30T10:00:00.000Z' }], 1, 40) },
    })
    setPocketBaseClient(fake as any)

    const mood = useMoodStore()
    await mood.fetchMoods()
    await mood.fetchMoods()

    expect(fake.calls.getList).toHaveLength(1)
  })

  it('menambah halaman mood berikutnya', async () => {
    let requestedPage = 1
    const fake = createFakePocketBase({
      siswa: {
        getList: (page: number) => {
          requestedPage = page
          return {
            ...listOf([{ id: `s${page}`, updated: '2026-11-30T10:00:00.000Z' }], page, 40),
            totalItems: 2,
            totalPages: 2,
          }
        },
      },
    })
    setPocketBaseClient(fake as any)

    const mood = useMoodStore()
    await mood.fetchMoods()
    const result = await mood.loadMore()

    expect(requestedPage).toBe(2)
    expect(result.items).toHaveLength(2)
    expect(result.page).toBe(2)
  })

  it('menyimpan mood baru dan memperbarui cache siswa', async () => {
    let updatedStudent: any = null
    const fake = createFakePocketBase({
      siswa: {
        getList: () => listOf([{ id: 's1', nama: 'Ana', updated: '2026-11-30T10:00:00.000Z' }], 1, 40),
        update: (_id: string, payload: any) => {
          updatedStudent = {
            id: 's1',
            nama: 'Ana',
            currentMood: payload.currentMood,
            updated: '2026-11-30T11:00:00.000Z',
          }
          return updatedStudent
        },
      },
    })
    setPocketBaseClient(fake as any)

    const mood = useMoodStore()
    const reference = useReferenceStore()
    await mood.fetchMoods()

    const result = await mood.setMood('s1', { name: 'fire', emoji: '🔥' })

    expect(result.currentMood).toEqual({ name: 'fire', emoji: '🔥' })
    expect(fake.calls.update[0]).toEqual(['siswa', 's1', { currentMood: { name: 'fire', emoji: '🔥' } }])
    expect(reference.studentsById.s1.currentMood).toEqual({ name: 'fire', emoji: '🔥' })
    expect(mood.moods.items[0].currentMood).toEqual({ name: 'fire', emoji: '🔥' })
  })

  it('mengosongkan state mood', async () => {
    const fake = createFakePocketBase({
      siswa: { getList: () => listOf([{ id: 's1', updated: '2026-11-30T10:00:00.000Z' }], 1, 40) },
    })
    setPocketBaseClient(fake as any)

    const mood = useMoodStore()
    await mood.fetchMoods()
    mood.reset()

    expect(mood.moods.items).toEqual([])
    expect(mood.moods.totalItems).toBe(0)
  })
})
