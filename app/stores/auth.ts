import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { usePocketBaseClient } from '~/composables/pocketBaseClient'
import type { AuthUser } from '~/types/entities'

// Menyimpan data autentikasi dan identitas user yang sedang login.
export const useAuthStore = defineStore('auth', () => {
  const client = usePocketBaseClient()
  const user = ref<AuthUser | null>(null)
  const isLoggedIn = computed(() => user.value !== null)

  // Menyalin data user dari authStore PocketBase ke state Pinia.
  function hydrate(): AuthUser | null {
    if (!client.authStore.isValid) {
      user.value = null
      return null
    }

    const record = client.authStore.record ?? client.authStore.model

    if (!record) {
      user.value = null
      return null
    }

    user.value = {
      id: record.id,
      username: record.username,
      email: record.email,
      siswa: record.siswa,
      program_keahlian: record.program_keahlian,
    }

    return user.value
  }

  // Melakukan login lalu menyimpan data user ke state.
  async function login(username: string, password: string): Promise<AuthUser | null> {
    await client.collection('student_users').authWithPassword(username, password)
    return hydrate()
  }

  // Mengubah password user yang sedang login.
  async function changePassword(
    oldPassword: string,
    password: string,
    passwordConfirm: string,
  ): Promise<void> {
    if (!user.value?.id) return

    await client.collection('student_users').update(user.value.id, {
      oldPassword,
      password,
      passwordConfirm,
    })
  }

  // Menghapus sesi PocketBase dan state user.
  function logout(): void {
    client.authStore.clear()
    user.value = null
  }

  // Mengosongkan state autentikasi tanpa menghapus sesi PocketBase.
  function reset(): void {
    user.value = null
  }

  hydrate()

  return { user, isLoggedIn, hydrate, login, changePassword, logout, reset }
})
