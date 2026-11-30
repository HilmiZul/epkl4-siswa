import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { setPocketBaseClient } from '~/composables/pocketBaseClient'
import { useReferenceStore } from '~/stores/reference'
import { createFakePocketBase, listOf, notFoundError } from './helpers/fakePocketBase'

describe('reference store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('mengambil elemen CP sekali lalu memakai cache', async () => {
    const elements = [{ id: 'e1', elemen: 'Elemen 1' }]
    const fake = createFakePocketBase({
      elemen_cp: { getFullList: () => elements },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()

    expect(await reference.fetchElements('program1')).toEqual(elements)
    expect(await reference.fetchElements('program1')).toEqual(elements)
    expect(fake.calls.getFullList).toHaveLength(1)

    await reference.fetchElements('program1', { force: true })
    expect(fake.calls.getFullList).toHaveLength(2)
  })

  it('menggabungkan request siswa yang berjalan bersamaan', async () => {
    const student = { id: 'student1', nama: 'Siswa' }
    const fake = createFakePocketBase({
      siswa: { getOne: () => student },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()
    const [first, second] = await Promise.all([
      reference.fetchStudent('student1'),
      reference.fetchStudent('student1'),
    ])

    expect(first).toEqual(student)
    expect(second).toEqual(student)
    expect(fake.calls.getOne).toHaveLength(1)
  })

  it('mengambil pemetaan dengan filter siswa yang konsisten', async () => {
    const mapping = listOf([{ id: 'mapping1', siswa: 'student1', iduka: 'iduka1' }], 1, 1)
    const fake = createFakePocketBase({
      pemetaan: { getList: () => mapping },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()
    const result = await reference.fetchStudentMapping('student1')

    expect(result.items).toHaveLength(1)
    expect(fake.calls.getList[0][0]).toBe('pemetaan')
    expect(fake.calls.getList[0][3]).toMatchObject({
      filter: 'siswa="student1"',
    })
  })

  it('mengembalikan null jika pemetaan pembimbing tidak ditemukan', async () => {
    const fake = createFakePocketBase({
      pemetaan_pembimbing: {
        getFirstListItem: () => {
          throw notFoundError()
        },
      },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()

    expect(await reference.fetchTeacherMapping('teacher1')).toBeNull()
    expect(await reference.fetchTeacherMapping('teacher1')).toBeNull()
    expect(fake.calls.getFirstListItem).toHaveLength(1)
  })

  it('menandai pemetaan IDUKA dan guru sebagai lengkap', async () => {
    const fake = createFakePocketBase({
      pemetaan: { getList: () => listOf([{ id: 'mapping1', siswa: 'student1', iduka: 'iduka1' }], 1, 1) },
      siswa: { getOne: () => ({ id: 'student1', guru_pembimbing: 'teacher1' }) },
      pemetaan_pembimbing: { getFirstListItem: () => ({ id: 'teacherMapping1' }) },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()
    const flags = await reference.fetchMappingFlags('student1')

    expect(flags).toEqual({ hasMappingIduka: true, hasMappingTeacher: true })
  })

  it('menandai pemetaan guru belum lengkap jika tidak ada pemetaan pembimbing', async () => {
    const fake = createFakePocketBase({
      pemetaan: { getList: () => listOf([{ id: 'mapping1', siswa: 'student1', iduka: 'iduka1' }], 1, 1) },
      siswa: { getOne: () => ({ id: 'student1', guru_pembimbing: 'teacher1' }) },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()
    const flags = await reference.fetchMappingFlags('student1')

    expect(flags).toEqual({ hasMappingIduka: true, hasMappingTeacher: false })
  })

  it('menyimpan hasil update IDUKA ke cache', async () => {
    const fake = createFakePocketBase({
      iduka: {
        update: () => ({ id: 'iduka1', nama: 'PT Baru', pimpinan: 'Pimpinan' }),
      },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()
    const result = await reference.updateIduka('iduka1', { pimpinan: 'Pimpinan' })

    expect(result.nama).toBe('PT Baru')
    expect(reference.idukasById.iduka1.nama).toBe('PT Baru')
    expect(fake.calls.update[0]).toEqual(['iduka', 'iduka1', { pimpinan: 'Pimpinan' }])
  })

  it('menghapus cache pemetaan setelah invalidation', async () => {
    const fake = createFakePocketBase({
      pemetaan: { getList: () => listOf([{ id: 'mapping1', siswa: 'student1' }], 1, 1) },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()
    await reference.fetchStudentMapping('student1')
    reference.invalidateMappings()

    expect(reference.mappingsByStudent.student1).toBeUndefined()
  })

  it('mengosongkan seluruh cache referensi', async () => {
    const elements = [{ id: 'e1' }]
    const fake = createFakePocketBase({
      elemen_cp: { getFullList: () => elements },
      siswa: { getOne: () => ({ id: 'student1' }) },
    })
    setPocketBaseClient(fake as any)

    const reference = useReferenceStore()
    await Promise.all([
      reference.fetchElements('program1'),
      reference.fetchStudent('student1'),
    ])

    reference.reset()

    expect(reference.elementsByProgram).toEqual({})
    expect(reference.studentsById).toEqual({})
  })
})
