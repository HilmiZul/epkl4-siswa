// Memformat tanggal menjadi format panjang bahasa Indonesia.
export function formatDateLong(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(date)
}

// Memformat tanggal dan waktu menjadi format bahasa Indonesia.
export function formatDateTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date)
}
