import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { setPocketBaseClient } from '~/composables/pocketBaseClient'
import { useAuthStore } from '~/stores/auth'
import { createFakePocketBase } from './helpers/fakePocketBase'

const record = {
  id: 'user1',
  username: 'bun',
  email: 'bun@example.com',
  siswa: 'student1',
  program_keahlian: 'program1',
}

describe('auth store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('mengisi user dari sesi PocketBase yang valid', () => {
    const fake = createFakePocketBase()
    fake.authStore.isValid = true
    fake.authStore.record = record
    setPocketBaseClient(fake as any)

    const auth = useAuthStore()

    expect(auth.user).toMatchObject(record)
    expect(auth.isLoggedIn).toBe(true)
  })

  it('mengosongkan user jika sesi tidak valid', () => {
    const fake = createFakePocketBase()
    fake.authStore.isValid = false
    setPocketBaseClient(fake as any)

    const auth = useAuthStore()

    expect(auth.user).toBeNull()
    expect(auth.isLoggedIn).toBe(false)
  })

  it('login memakai collection student_users lalu menyimpan user', async () => {
    const fake = createFakePocketBase()
    fake.authStore.isValid = true
    fake.authStore.record = record
    setPocketBaseClient(fake as any)

    const auth = useAuthStore()
    const result = await auth.login('bun', '00000000')

    expect(result).toMatchObject(record)
    expect(fake.calls.authWithPassword[0]).toEqual(['student_users', 'bun', '00000000'])
  })

  it('logout menghapus sesi dan state user', () => {
    const fake = createFakePocketBase()
    fake.authStore.isValid = true
    fake.authStore.record = record
    setPocketBaseClient(fake as any)

    const auth = useAuthStore()
    auth.logout()

    expect(fake.authStore.clear).toHaveBeenCalled()
    expect(auth.user).toBeNull()
  })

  it('changePassword mengirim password lama dan baru ke PocketBase', async () => {
    const fake = createFakePocketBase()
    fake.authStore.isValid = true
    fake.authStore.record = record
    setPocketBaseClient(fake as any)

    const auth = useAuthStore()
    await auth.changePassword('oldpass1', 'newpass1', 'newpass1')

    expect(fake.calls.update[0]).toEqual([
      'student_users',
      'user1',
      { oldPassword: 'oldpass1', password: 'newpass1', passwordConfirm: 'newpass1' },
    ])
  })
})
