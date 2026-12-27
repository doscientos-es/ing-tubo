import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/config', (route) =>
    route.fulfill({
      json: {
        test: false,
        ai: false,
        imageAi: false,
        email: false,
        supabaseUrl: 'http://localhost:3001/supabase',
        supabaseKey: 'test-key',
      },
    }),
  )
})
async function expectLayout(page: Page, name: string) {
  for (const width of [1440, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 860 })
    const layout = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const [panel, form, photo] = [box('.auth-panel'), box('.auth-form'), box('.auth-visual')]
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        inset: Math.min(form.left - panel.left, panel.right - form.right),
        photo: Math.min(photo.width, photo.height),
        loaded: document.querySelector<HTMLImageElement>('.auth-visual img')!.naturalWidth,
        controls: Array.from(
          document.querySelectorAll(
            '.auth-form [data-slot=input], .auth-form [data-slot=input-group]',
          ),
          (control) => control.getBoundingClientRect().height,
        ),
      }
    })
    expect(layout.overflow).toBeLessThanOrEqual(0)
    expect(layout.inset).toBeGreaterThanOrEqual(24)
    expect(layout.photo).toBeGreaterThanOrEqual(180)
    expect(layout.loaded).toBeGreaterThan(0)
    expect(layout.controls.every((height) => height === 46)).toBeTruthy()
    await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`), fullPage: true })
  }
}
test('sign in explains wrong credentials in Spanish', async ({ page }) => {
  await page.route('**/auth/v1/token**', (route) =>
    route.fulfill({
      status: 400,
      headers: { 'x-supabase-api-version': '2024-01-01' },
      json: { code: 'invalid_credentials', message: 'Invalid login credentials' },
    }),
  )
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible()
  await page.locator('.auth-visual img').evaluate((image: HTMLImageElement) => image.decode())
  await expectLayout(page, 'login')
  await page.getByLabel('Correo electrónico').fill('persona@example.invalid')
  await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('El correo o la contraseña no son correctos.')
})
test('password reset has its own step and confirmation', async ({ page }) => {
  await page.route('**/auth/v1/recover**', (route) => route.fulfill({ json: {} }))
  await page.goto('/')
  await page.getByRole('button', { name: 'He olvidado mi contraseña' }).click()
  await expect(page.getByRole('heading', { name: 'Recupera tu acceso' })).toBeFocused()
  await page.locator('.auth-visual img').evaluate((image: HTMLImageElement) => image.decode())
  await expectLayout(page, 'reset')
  await page.getByLabel('Correo electrónico').fill('persona@example.invalid')
  const request = page.waitForRequest('**/auth/v1/recover**')
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  expect((await request).url()).toContain(encodeURIComponent('http://localhost:3001/recuperar'))
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible()
  await expect(page.getByText(/persona@example\.invalid/)).toBeVisible()
  await page.getByRole('button', { name: 'Volver a iniciar sesión' }).click()
  await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible()
})
test('new password validates the repetition and reports an expired link', async ({ page }) => {
  await page.goto('/recuperar')
  await expect(page.getByRole('heading', { name: 'Crea tu nueva contraseña' })).toBeVisible()
  await page.locator('.auth-visual img').evaluate((image: HTMLImageElement) => image.decode())
  await expectLayout(page, 'recovery')
  await page.getByLabel('Nueva contraseña').fill('contraseña-de-prueba')
  await page.getByLabel('Repetir contraseña').fill('otra-contraseña')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByRole('alert')).toContainText('repite la misma contraseña')
  await page.getByLabel('Repetir contraseña').fill('contraseña-de-prueba')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByRole('alert')).toContainText('El enlace no es válido o ha caducado')
})
