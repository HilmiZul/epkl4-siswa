import { vi } from 'vitest'

// Membuat error 404 yang menyerupai respons PocketBase.
export function notFoundError() {
  return Object.assign(new Error('Not found'), { status: 404 })
}

// Membuat respons daftar kosong dengan bentuk PocketBase.
export function emptyList(page = 1, perPage = 1) {
  return {
    page,
    perPage,
    totalItems: 0,
    totalPages: 0,
    items: [],
  }
}

// Membuat respons daftar dari kumpulan item.
export function listOf(items: any[], page = 1, perPage = 30) {
  return {
    page,
    perPage,
    totalItems: items.length,
    totalPages: items.length > 0 ? Math.ceil(items.length / perPage) : 0,
    items,
  }
}

interface CollectionHandlers {
  getList?: (...args: any[]) => any
  getFullList?: (...args: any[]) => any
  getOne?: (...args: any[]) => any
  getFirstListItem?: (...args: any[]) => any
  create?: (...args: any[]) => any
  update?: (...args: any[]) => any
  subscribe?: (...args: any[]) => any
  authWithPassword?: (...args: any[]) => any
}

// Membuat PocketBase palsu untuk pengujian store tanpa jaringan.
export function createFakePocketBase(handlers: Record<string, CollectionHandlers> = {}) {
  const calls: Record<string, any[][]> = {
    getList: [],
    getFullList: [],
    getOne: [],
    getFirstListItem: [],
    create: [],
    update: [],
    subscribe: [],
    authWithPassword: [],
  }

  const collections = new Map<string, any>()

  const collection = (name: string) => {
    if (!collections.has(name)) {
      const handler = handlers[name] ?? {}

      collections.set(name, {
        getList: async (...args: any[]) => {
          calls.getList.push([name, ...args])
          return handler.getList ? handler.getList(...args) : emptyList()
        },
        getFullList: async (...args: any[]) => {
          calls.getFullList.push([name, ...args])
          return handler.getFullList ? handler.getFullList(...args) : []
        },
        getOne: async (...args: any[]) => {
          calls.getOne.push([name, ...args])
          return handler.getOne ? handler.getOne(...args) : {}
        },
        getFirstListItem: async (...args: any[]) => {
          calls.getFirstListItem.push([name, ...args])
          if (handler.getFirstListItem) return handler.getFirstListItem(...args)
          throw notFoundError()
        },
        create: async (...args: any[]) => {
          calls.create.push([name, ...args])
          return handler.create ? handler.create(...args) : { id: 'created' }
        },
        update: async (...args: any[]) => {
          calls.update.push([name, ...args])
          return handler.update ? handler.update(...args) : { id: args[0] }
        },
        subscribe: async (...args: any[]) => {
          calls.subscribe.push([name, ...args])
          if (handler.subscribe) return handler.subscribe(...args)
          return vi.fn(async () => {})
        },
        authWithPassword: async (...args: any[]) => {
          calls.authWithPassword.push([name, ...args])
          return handler.authWithPassword ? handler.authWithPassword(...args) : {}
        },
      })
    }

    return collections.get(name)
  }

  const client = {
    collection,
    calls,
    authStore: {
      isValid: true,
      record: null as any,
      model: null as any,
      clear: vi.fn(() => {
        client.authStore.isValid = false
        client.authStore.record = null
        client.authStore.model = null
      }),
    },
    autoCancellation: vi.fn(),
    realtime: { unsubscribe: vi.fn() },
  }

  return client
}

// Mengosongkan panggilan yang sudah tercatat pada PocketBase palsu.
export function clearCalls(client: ReturnType<typeof createFakePocketBase>) {
  for (const key of Object.keys(client.calls)) client.calls[key] = []
}
