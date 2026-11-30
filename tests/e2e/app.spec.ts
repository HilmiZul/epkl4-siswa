import { expect, test, type Page } from '@playwright/test'

const username = 'bun'
const password = '00000000'
const studentName = 'ZAHRA AFIFAH HIFDILLAH'

async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: /Masuk/ }).click()
  await page.waitForURL('http://localhost:3100/')
  await expect(page.getByText(studentName)).toBeVisible()
}

test('halaman terlindungi mengalihkan ke login', async ({ page }) => {
  await page.goto('/jurnal')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('LOGIN', { exact: true })).toBeVisible()
})

test('login dengan password salah menampilkan pesan error', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill('salah-password')
  await page.getByRole('button', { name: /Masuk/ }).click()

  await expect(page.getByText('Kombinasi salah.')).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test('login berhasil menampilkan ringkasan Home', async ({ page }) => {
  await login(page)

  await expect(page.getByText('Jurnal Harian')).toBeVisible()
  await expect(page.getByText('PT Len Industri (Persero)')).toBeVisible()
  await expect(page.getByText('Ayo buat Jurnal hari ini')).toBeVisible()
  await expect(page.locator('.card').filter({ hasText: 'Jurnal Harian' }).first()).toContainText('2')
  await expect(page.getByText('FRAZA SAKA AFGANI')).toBeVisible()
})

test('semua halaman utama dapat dibuka tanpa error', async ({ page }) => {
  await login(page)

  await page.goto('/iduka')
  await expect(page.getByText('PT Len Industri (Persero)').first()).toBeVisible()
  await expect(page.locator('#pimpinan')).toBeVisible()

  await page.goto('/elemen')
  await expect(page.getByText('Internalisasi dan penerapan soft skills').first()).toBeVisible()

  await page.goto('/jurnal')
  await expect(page.getByText('pengujian dan percobaan', { exact: false })).toBeVisible()
  await expect(page.locator('.card-header').filter({ hasText: 'Jurnal' }).first()).toBeVisible()

  await page.goto('/nilai')
  await expect(page.getByText('Nilai Elemen 1')).toBeVisible()

  await page.goto('/proyek')
  await expect(page.locator('form input[type="text"]').first()).toHaveValue(
    'Smart Home automation door lock scheduled',
  )

  await page.goto('/mood')
  await expect(page.getByText('Mood Orang Lain')).toBeVisible()
  await expect(page.locator('.list-group-item').first()).toBeVisible()

  await page.goto('/ubah-password')
  await expect(page.locator('.card-header').filter({ hasText: 'Ubah Password' })).toBeVisible()
  await expect(page.locator('#oldPassword')).toBeVisible()
})

test('halaman tambah jurnal mengalihkan ke daftar jurnal di desktop', async ({ page }) => {
  await login(page)
  await page.goto('/jurnal/tambah')

  await expect(page).toHaveURL(/\/jurnal$/)
})

test('memilih mood menutup daftar pilihan dan memperbarui tampilan', async ({ page }) => {
  await login(page)

  await page.locator('.mood-container').click()
  await expect(page.locator('.mood-item')).toBeVisible()
  await page.locator('.mood-item li').filter({ hasText: '🔥' }).click()

  await expect(page.locator('.mood-bubble')).toContainText('I feel fire!')
  await expect(page.locator('.mood-item')).toHaveCount(0)

  // Kembalikan mood awal agar data pengujian tetap konsisten.
  await page.locator('.mood-container').click()
  await page.locator('.mood-item li').filter({ hasText: '😃' }).click()
  await expect(page.locator('.mood-bubble')).toContainText('I feel happy!')
})

test('navigasi ulang ke Home memakai cache tanpa request data baru', async ({ page }) => {
  await login(page)

  let countRequests = false
  let dataRequests = 0

  page.on('request', (request) => {
    if (!countRequests || request.method() !== 'GET') return

    if (/\/api\/collections\/(siswa|pemetaan|jurnal|nilai|proyek|elemen_cp)\/records/.test(request.url())) {
      dataRequests += 1
    }
  })

  await page.locator('.side-nav a[href="/elemen"]').click()
  await expect(page.getByText('Internalisasi dan penerapan soft skills').first()).toBeVisible()

  countRequests = true
  await page.locator('.side-nav a[href="/"]').click()
  await expect(page.getByText(studentName)).toBeVisible()
  await page.waitForTimeout(800)

  expect(dataRequests).toBe(0)
})

test('logout menghapus sesi dan mengembalikan ke login', async ({ page }) => {
  await login(page)

  await page.goto('/logout')
  await expect(page).toHaveURL(/\/login$/)

  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
})
