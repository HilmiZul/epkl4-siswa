import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { setPocketBaseClient } from '~/composables/pocketBaseClient'
import { useGradeStore } from '~/stores/grade'
import { useProjectStore } from '~/stores/project'
import { createFakePocketBase, listOf, notFoundError } from './helpers/fakePocketBase'

describe('grade store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('mengambil nilai siswa dan memakai cache', async () => {
    const grade = { id: 'g1', siswa: 's1', nilai_elemen1: 90 }
    const fake = createFakePocketBase({
      nilai: { getFirstListItem: () => grade },
    })
    setPocketBaseClient(fake as any)

    const store = useGradeStore()

    expect(await store.fetchCertificate('s1')).toEqual(grade)
    expect(await store.fetchCertificate('s1')).toEqual(grade)
    expect(fake.calls.getFirstListItem).toHaveLength(1)
  })

  it('menyimpan hasil null jika nilai belum ada', async () => {
    const fake = createFakePocketBase({
      nilai: {
        getFirstListItem: () => {
          throw notFoundError()
        },
      },
    })
    setPocketBaseClient(fake as any)

    const store = useGradeStore()

    expect(await store.fetchCertificate('s1')).toBeNull()
    expect(store.certificatesByStudent.s1).toBeNull()
  })

  it('mengambil status pemetaan untuk halaman nilai', async () => {
    const fake = createFakePocketBase({
      pemetaan: { getList: () => listOf([{ id: 'm1', siswa: 's1' }], 1, 1) },
      siswa: { getOne: () => ({ id: 's1', guru_pembimbing: 't1' }) },
      pemetaan_pembimbing: { getFirstListItem: () => ({ id: 'tm1' }) },
    })
    setPocketBaseClient(fake as any)

    const store = useGradeStore()
    const flags = await store.fetchMappingFlags('s1')

    expect(flags).toEqual({ hasMappingIduka: true, hasMappingTeacher: true })
  })

  it('memperbarui cache setelah membuat dan mengubah nilai', async () => {
    const fake = createFakePocketBase({
      nilai: {
        create: () => ({ id: 'g1', siswa: 's1', nilai_elemen1: 80 }),
        update: () => ({ id: 'g1', siswa: 's1', nilai_elemen1: 95 }),
      },
    })
    setPocketBaseClient(fake as any)

    const store = useGradeStore()
    await store.createGrade({ siswa: 's1' })
    expect(store.certificatesByStudent.s1.nilai_elemen1).toBe(80)

    const updated = await store.updateGrade('g1', { siswa: 's1' })
    expect(updated.nilai_elemen1).toBe(95)
    expect(store.certificatesByStudent.s1.nilai_elemen1).toBe(95)
  })

  it('mengosongkan state nilai', async () => {
    const fake = createFakePocketBase({
      nilai: { create: () => ({ id: 'g1', siswa: 's1' }) },
    })
    setPocketBaseClient(fake as any)

    const store = useGradeStore()
    await store.createGrade({ siswa: 's1' })
    store.reset()

    expect(store.certificatesByStudent).toEqual({})
  })
})

describe('project store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('mengambil proyek siswa dan memakai cache', async () => {
    const project = { id: 'p1', siswa: 's1', judul: 'Proyek' }
    const fake = createFakePocketBase({
      proyek: { getFirstListItem: () => project },
    })
    setPocketBaseClient(fake as any)

    const store = useProjectStore()

    expect(await store.fetchProject('s1')).toEqual(project)
    expect(await store.fetchProject('s1')).toEqual(project)
    expect(fake.calls.getFirstListItem).toHaveLength(1)
  })

  it('mengembalikan null jika proyek belum ada', async () => {
    const fake = createFakePocketBase({
      proyek: {
        getFirstListItem: () => {
          throw notFoundError()
        },
      },
    })
    setPocketBaseClient(fake as any)

    const store = useProjectStore()

    expect(await store.fetchProject('s1')).toBeNull()
    expect(store.projectsByStudent.s1).toBeNull()
  })

  it('membuat proyek lalu menginvalidasi cache', async () => {
    const fake = createFakePocketBase({
      proyek: { create: () => ({ id: 'p1', siswa: 's1', judul: 'Baru' }) },
    })
    setPocketBaseClient(fake as any)

    const store = useProjectStore()
    await store.fetchProject('s1')
    await store.createProject({ siswa: 's1', judul: 'Baru' })

    expect(store.projectsByStudent.s1).toBeUndefined()
    expect(fake.calls.create[0]).toEqual(['proyek', { siswa: 's1', judul: 'Baru' }])
  })

  it('memperbarui proyek lalu menginvalidasi cache', async () => {
    const fake = createFakePocketBase({
      proyek: { update: () => ({ id: 'p1', siswa: 's1', judul: 'Diubah' }) },
    })
    setPocketBaseClient(fake as any)

    const store = useProjectStore()
    const result = await store.updateProject('p1', { judul: 'Diubah' })

    expect(result.judul).toBe('Diubah')
    expect(fake.calls.update[0]).toEqual(['proyek', 'p1', { judul: 'Diubah' }])
  })

  it('mengambil status pemetaan untuk halaman proyek', async () => {
    const fake = createFakePocketBase({
      pemetaan: { getList: () => listOf([{ id: 'm1', siswa: 's1' }], 1, 1) },
      siswa: { getOne: () => ({ id: 's1', guru_pembimbing: '' }) },
    })
    setPocketBaseClient(fake as any)

    const store = useProjectStore()
    const flags = await store.fetchMappingFlags('s1')

    expect(flags).toEqual({ hasMappingIduka: true, hasMappingTeacher: false })
  })
})
