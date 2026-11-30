import { useState } from '#imports'

// Membuat label tanggal hari ini dalam format bahasa Indonesia.
function getTodayLabel(): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date())
}

// Mengembalikan tanggal hari ini dan memperbarui state jika tanggal sudah berganti.
export const useServerDay = (): string => {
  const today = useState<string>('today', () => getTodayLabel())
  const currentLabel = getTodayLabel()

  if (today.value !== currentLabel) today.value = currentLabel

  return today.value
}
