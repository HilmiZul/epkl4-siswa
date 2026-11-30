import { describe, expect, it, vi } from 'vitest'
import { CACHE_TTL, createCacheKey, isFresh, removeCacheKeys } from '~/utils/cache'
import { formatDateLong, formatDateTime } from '~/utils/date'
import { isNotFound } from '~/utils/errors'

describe('cache helpers', () => {
  it('menganggap data baru masih segar', () => {
    expect(isFresh(Date.now(), CACHE_TTL.journal)).toBe(true)
  })

  it('menganggap data lama sudah tidak segar', () => {
    expect(isFresh(Date.now() - CACHE_TTL.journal - 1, CACHE_TTL.journal)).toBe(false)
  })

  it('menganggap timestamp kosong tidak segar', () => {
    expect(isFresh(0, CACHE_TTL.journal)).toBe(false)
  })

  it('membuat key cache tanpa nilai kosong', () => {
    expect(createCacheKey('journals', 'user1', '', null, undefined, 2)).toBe('journals:user1:2')
  })

  it('menghapus semua key dengan prefix tertentu', () => {
    const cache: Record<string, unknown> = {
      'journal:user1': 1,
      'journal:user1:more': 2,
      'student:user1': 3,
    }

    removeCacheKeys(cache, 'journal:')

    expect(cache).toEqual({ 'student:user1': 3 })
  })
})

describe('date helpers', () => {
  it('memformat tanggal panjang dalam bahasa Indonesia', () => {
    const result = formatDateLong('2026-11-30T10:00:00.000Z')
    expect(result).toContain('2026')
    expect(result.toLowerCase()).toContain('november')
  })

  it('memformat tanggal dan waktu dalam bahasa Indonesia', () => {
    const result = formatDateTime('2026-11-30T10:00:00.000Z')
    expect(result).toContain('2026')
    expect(result).toMatch(/\d{2}[.:]\d{2}/)
  })
})

describe('error helpers', () => {
  it('mendeteksi error 404', () => {
    expect(isNotFound({ status: 404 })).toBe(true)
  })

  it('menolak error selain 404 dan nilai bukan objek', () => {
    expect(isNotFound({ status: 500 })).toBe(false)
    expect(isNotFound(null)).toBe(false)
    expect(isNotFound('404')).toBe(false)
  })
})
