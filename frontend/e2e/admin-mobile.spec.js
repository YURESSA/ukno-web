import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('data-store', JSON.stringify({
    auth_key: 'mock', role: 'admin',
  })))
  await page.route('**/api/**', route => route.fulfill({
    json: route.request().url().endsWith('/users')
      ? Array.from({ length: 11 }, (_, i) => ({
        user_id: i + 1,
        full_name: i ? 'Участник ' + i : 'Тестовый пользователь',
        email: 'alexandra.konstantinopolskaya.department@example.com',
      }))
      : [],
  }))
})

async function expectFits(page) {
  await expect.poll(() => page.locator('main, .n-modal, .n-form, .n-grid, .n-data-table-td')
    .evaluateAll(nodes => nodes.filter(el => el.scrollWidth > el.clientWidth + 1)
      .map(el => el.className))).toEqual([])
}

test('Карточки пользователей, редактирование и смена ширины', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/panel/users')
  const name = page.getByText('Тестовый пользователь')
  await expect(name).toBeVisible()
  await expectFits(page)
  const email = page.locator('.admin-email').first()
  await expect(email).toHaveCSS('text-overflow', 'ellipsis')
  expect(await email.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
  await page.locator('main').evaluate(el => { el.scrollTop = el.scrollHeight })
  await expect(page.locator('.n-pagination')).toBeInViewport({ ratio: 1 })
  await name.click()
  await expect(page.getByText('Редактирование пользователя')).toBeVisible()
  await expectFits(page)
  await page.getByText('Отмена').click()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('th').filter({ hasText: 'ФИО' })).toBeVisible()
})

test('Меню, выгрузка броней и сессии событий', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 })
  await page.goto('/panel/users')
  await page.getByLabel('Открыть меню').click()
  await page.locator('nav').getByText('Брони').click()
  await page.getByText('Выгрузка в Excel').click()
  await expect(page.locator('input[type=date]')).toHaveCount(2)
  await expectFits(page)
  await page.getByText('Отмена').click()
  await page.getByLabel('Открыть меню').click()
  await page.locator('nav').getByText('События').click()
  await expect(page.locator('h3')).toHaveText('События')
  await page.locator('.add--btn').click()
  await page.getByText('Перейти к сессиям').click()
  await page.getByText('Добавить новую дату/сессию').click()
  await expect(page.locator('input[type=datetime-local]')).toBeVisible()
  await expectFits(page)
})
