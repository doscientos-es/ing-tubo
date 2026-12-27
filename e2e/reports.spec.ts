import { writeFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'

import type { Report } from '../src/features/reports/domain/report'
const origin = 'http://localhost:3001'
test('create, edit, publish, snapshot isolation, PDF and revoke', async ({ page, request }) => {
  const api = async (data: unknown) => {
    const result = await request.post('/api/workspace', { headers: { Origin: origin }, data })
    expect(result.ok(), await result.text()).toBeTruthy()
    return result.json()
  }
  const report = (await api({ action: 'example' })) as Report
  await page.goto(`/informes/${report.id}?view=contenido`)
  await expect(
    page.getByRole('heading', { name: 'Rehabilitación de fachada · Edificio Arrieta' }),
  ).toBeVisible()
  await page
    .getByLabel('Texto del bloque 1')
    .fill('Contenido corregido en navegador para la prueba de revisión.')
  await page.getByText('He revisado este apartado', { exact: true }).click()
  await page.getByRole('button', { name: 'Guardar apartado', exact: true }).click()
  await expect(page.getByText('Apartado revisado', { exact: true })).toBeVisible()
  let envelope = (await api({ action: 'get', id: report.id })) as { report: Report }
  for (const section of envelope.report.sections.filter((s) => !s.reviewed)) {
    await api({
      action: 'section',
      id: report.id,
      version: envelope.report.version,
      section: { ...section, reviewed: true },
    })
    envelope = (await api({ action: 'get', id: report.id })) as { report: Report }
  }
  await page.reload()
  await page.getByRole('button', { name: 'Compartir', exact: true }).click()
  await page.getByRole('button', { name: 'Publicar informe', exact: true }).click()
  await expect(page.getByText(/Versión publicada · Revisión/)).toBeVisible()
  await page.getByRole('button', { name: 'Enviar por correo' }).click()
  await page.getByRole('textbox', { name: /^Para/ }).fill('cliente@example.invalid')
  await page.getByRole('button', { name: 'Enviar enlace', exact: true }).click()
  await expect(page.getByText('Enlace enviado a cliente@example.invalid')).toBeVisible()
  const sent = (await api({ action: 'get', id: report.id })) as {
    report: Report
    deliveries: { id: string; to: string[]; subject: string }[]
  }
  expect(sent.deliveries).toHaveLength(1)
  const delivery = sent.deliveries[0]
  expect(delivery).toBeTruthy()
  await api({
    action: 'send-email',
    id: report.id,
    version: sent.report.version,
    delivery: {
      deliveryId: delivery?.id,
      publicationToken: sent.report.publication?.token,
      to: delivery?.to,
      subject: delivery?.subject,
      message: '',
    },
  })
  expect((await api({ action: 'get', id: report.id })).deliveries).toHaveLength(1)
  envelope = (await api({ action: 'get', id: report.id })) as { report: Report }
  const token = envelope.report.publication?.token
  expect(token).toBeTruthy()
  const sharedHtml = await request.get(`/informe/${token}`)
  expect(sharedHtml.status()).toBe(200)
  const html = await sharedHtml.text()
  expect(html).toMatch(/<meta[^>]*property="og:title"[^>]*content="[^"]*Arrieta/)
  expect(html).toContain(`property="og:image" content="${origin}/api/og/${token}`)
  expect(html).toContain('name="twitter:card" content="summary_large_image"')
  const og = await request.get(`/api/og/${token}`)
  expect(og.headers()['content-type']).toBe('image/png')
  const png = await og.body()
  expect(png.readUInt32BE(16)).toBe(1200)
  expect(png.readUInt32BE(20)).toBe(630)
  await writeFile(test.info().outputPath('og-preview.png'), png)
  const before = await request.get(`/api/public/${token}`)
  expect(before.ok()).toBeTruthy()
  const snapshot = (await before.json()).report as Report
  await api({
    action: 'details',
    id: report.id,
    version: envelope.report.version,
    details: { ...envelope.report.details, title: 'Cambio privado que no se ha publicado' },
  })
  const after = await request.get(`/api/public/${token}`)
  expect((await after.json()).report.details.title).toBe(snapshot.details.title)
  const pdf = await request.get(`/api/public/${token}?pdf=1`)
  expect(pdf.headers()['content-type']).toBe('application/pdf')
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-')
  await page.goto(`/informe/${token}`)
  await expect(page.locator('.report-project')).toHaveText(snapshot.details.title)
  await expect(page.getByRole('button', { name: 'Descargar PDF' })).toBeVisible()
  envelope = (await api({ action: 'get', id: report.id })) as { report: Report }
  await api({ action: 'revoke', id: report.id, version: envelope.report.version })
  expect((await request.get(`/api/public/${token}`)).status()).toBe(404)
  expect((await request.get(`/api/og/${token}`)).status()).toBe(404)
  expect((await request.get(`/informe/${token}`)).status()).toBe(404)
})
test('mobile navigation, search and template editing are reachable', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Informes', exact: true })).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy()
  await page.getByRole('link', { name: 'Plantilla', exact: true }).last().click()
  await expect(page.getByRole('heading', { name: 'Plantilla', exact: true })).toBeVisible()
  await page.getByLabel('Nombre de la plantilla').fill('Memoria de prueba móvil')
  await page.getByRole('button', { name: 'Guardar nueva versión' }).click()
  await expect(
    page.getByText('Plantilla guardada. Los nuevos informes usarán esta versión.'),
  ).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy()
})

test('create an actual report from the compact mobile form', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/informes/nuevo')
  await expect(page.getByRole('heading', { name: 'Nuevo informe', exact: true })).toBeVisible()
  const field = page.getByLabel('Nombre de la obra')
  expect(await field.evaluate((element) => element.getBoundingClientRect().width)).toBeGreaterThan(
    330,
  )
  await expect(page.getByLabel('Técnico responsable')).toHaveCount(0)
  await page.getByRole('button', { name: 'Crear informe', exact: true }).click()
  await expect(
    page.getByText('Indica el nombre de la obra.', { exact: true }).first(),
  ).toBeVisible()
  await field.fill('Rehabilitación de cubierta · Prueba móvil')
  await page.getByLabel('Referencia').fill('IT-MOVIL-01')
  await page.getByLabel('Cliente / titular').fill('Cliente de prueba')
  await page.getByLabel('Emplazamiento').fill('Calle de prueba, Bilbao')
  await page
    .getByLabel('Descripción de la intervención')
    .fill(
      'Rehabilitación de cubierta. Los datos se han creado para una prueba funcional de navegación.',
    )
  await page.getByRole('button', { name: 'Datos técnicos y revisión' }).click()
  await page.getByLabel('Técnico responsable').fill('Profesional de prueba')
  await page.getByRole('button', { name: 'Crear informe', exact: true }).click()
  await expect(page.getByText('Arrastra los archivos de la obra', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Rehabilitación de cubierta · Prueba móvil' }),
  ).toBeVisible()
  await page.getByRole('tab', { name: 'Generar imagen', exact: true }).click()
  const studio = page.getByRole('tabpanel', { name: 'Generar imagen' })
  await studio.locator('input[type=file]').setInputFiles({
    name: 'ubicacion.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlWQAAAAASUVORK5CYII=',
      'base64',
    ),
  })
  await expect(page.locator('.base-image-preview')).toBeVisible()
  await studio
    .getByLabel('Indicaciones (opcional)')
    .fill('Vista desde la calle, con el andamio frente a la fachada.')
  await studio.getByRole('button', { name: 'Generar imagen', exact: true }).click()
  await expect(page.getByText('En cola', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('En cola', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Opciones de tu cuenta' }).last().click()
  await page.getByRole('menuitem', { name: 'Ajustes del espacio' }).click()
  await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible()
})
