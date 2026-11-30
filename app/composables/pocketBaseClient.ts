import PocketBase from 'pocketbase'

let client: PocketBase | null = null

// Membuat atau mengembalikan satu instance PocketBase untuk seluruh aplikasi.
export const usePocketBaseClient = (): PocketBase => {
  if (!client) {
    const config = useRuntimeConfig()
    const baseUrl = `${config.public.apiBaseUrl}:${config.public.apiPort}`
    client = new PocketBase(baseUrl)
    client.autoCancellation(false)
  }

  return client
}

// Mengganti instance PocketBase, dipakai oleh pengujian.
export const setPocketBaseClient = (nextClient: PocketBase | null): void => {
  client = nextClient
}

// Mengosongkan instance PocketBase, dipakai oleh pengujian.
export const resetPocketBaseClient = (): void => {
  client = null
}
