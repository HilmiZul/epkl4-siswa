import { computed, toRef } from 'vue'
import { useAuthStore } from '~/stores/auth'

// Mengembalikan state user dengan bentuk yang sama seperti composable sebelumnya.
export const usePocketBaseUser = () => {
  const auth = useAuthStore()
  auth.hydrate()

  return {
    user: toRef(auth, 'user'),
    isUserLoggedIn: computed(() => auth.isLoggedIn),
  }
}
