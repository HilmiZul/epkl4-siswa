import { expect, test, type Page } from '@playwright/test'
import { devices } from '@playwright/test'

test.use({ ...devices['Pixel 5'], channel: 'chrome' })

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

test('navigasi bawah tampil di mobile', async ({ page }) => {
  await login(page)

  await expect(page.locator('nav.fixed-bottom')).toBeVisible()
  await expect(page.locator('nav.fixed-bottom a[href="/jurnal"]')).toBeVisible()
  await expect(page.locator('nav.fixed-bottom a[href="/nilai"]')).toBeVisible()
  await expect(page.locator('nav.fixed-bottom a[href="/proyek"]')).toBeVisible()
})

test('tombol buat jurnal membuka form jurnal di mobile', async ({ page }) => {
  await login(page)
  await page.goto('/jurnal')

  await page.locator('.journal-button a').click()
  await expect(page).toHaveURL(/\/jurnal\/tambah$/)
  await expect(page.getByText('Buat Jurnal').first()).toBeVisible()
  await expect(page.locator('#foto')).toBeAttached()
  await expect(page.locator('#elemen')).toBeVisible()
  await expect(page.locator('#deskripsi')).toBeVisible()
})

test('halaman tambah nilai mengalihkan jika nilai sudah ada', async ({ page }) => {
  await login(page)
  await page.goto('/nilai/tambah')

  await expect(page).toHaveURL(/\/nilai$/)
})

test('halaman tambah proyek mengalihkan jika proyek sudah ada', async ({ page }) => {
  await login(page)
  await page.goto('/proyek/tambah')

  await expect(page).toHaveURL(/\/proyek$/)
})
