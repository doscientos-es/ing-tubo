import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'

import type { Report } from '../src/features/reports/domain/report'
import { initialTemplate } from '../src/features/reports/domain/template'
import { processNextJob } from '../src/features/reports/infrastructure/server/generation'

const origin = process.env.APP_ORIGIN ?? 'http://localhost:3000'
const url = process.env.VITE_SUPABASE_URL ?? ''
const publicKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
if (!url || !publicKey || !secret) throw new Error('Supabase configuration is required.')
const admin = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const organizationId = randomUUID()
const otherOrganizationId = randomUUID()
const suffix = randomUUID().slice(0, 8)
const createdUsers: string[] = []
const uploadedPaths: string[] = []
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
function check(error: { code?: string } | null, label: string) {
  if (error) throw new Error(`${label}: ${error.code ?? 'provider_error'}`)
}
async function provision(role: string, org: string) {
  const password = `${randomUUID()}Aa8!`
  const email = `ing-tubo-${suffix}-${role}@example.invalid`
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  check(created.error, 'create_test_user')
  assert(created.data.user)
  const userId = created.data.user.id
  createdUsers.push(userId)
  check(
    (
      await admin.from('memberships').insert({
        organization_id: org,
        user_id: userId,
        role: role === 'other' ? 'owner' : role,
        status: 'active',
      })
    ).error,
    'test_membership',
  )
  const client = createClient(url, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const session = await client.auth.signInWithPassword({ email, password })
  check(session.error, 'test_login')
  assert(session.data.session)
  return { token: session.data.session.access_token, client, email, password }
}
async function api(token: string | null, data: unknown, expected = 200) {
  const response = await fetch(`${origin}/api/workspace`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(data),
  })
  assert.equal(
    response.status,
    expected,
    `Unexpected HTTP status for ${(data as { action?: string }).action}`,
  )
  return response
}
try {
  check(
    (
      await admin.from('organizations').insert([
        { id: organizationId, name: `QA ${suffix}` },
        { id: otherOrganizationId, name: `QA other ${suffix}` },
      ])
    ).error,
    'test_organizations',
  )
  check(
    (
      await admin
        .from('templates')
        .insert({ organization_id: organizationId, version: 1, data: initialTemplate })
    ).error,
    'test_template',
  )
  const owner = await provision('owner', organizationId)
  const reader = await provision('reader', organizationId)
  const other = await provision('other', otherOrganizationId)
  await api(null, { action: 'list' }, 401)
  let report = (await (
    await api(owner.token, {
      action: 'create',
      details: {
        title: 'Rehabilitación de fachada · Arrieta',
        reference: 'IT-QA-001',
        client: 'Construcciones Norte',
        location: 'Bilbao, Bizkaia',
        description:
          'Intervención de rehabilitación de una fachada. Andamio multidireccional de 18 m de altura y 24 m de longitud. Los datos se han creado para una prueba funcional del sistema.',
        scaffold: 'Andamio multidireccional',
        height: '18 m',
        length: '24 m',
        observations: 'No se aportan instrucciones específicas ni resultados resistentes.',
        technician: 'Responsable de revisión',
      },
    })
  ).json()) as Report
  await api(other.token, { action: 'get', id: report.id }, 404)
  await api(
    reader.token,
    { action: 'details', id: report.id, version: report.version, details: report.details },
    403,
  )
  const updated = (await (
    await api(owner.token, {
      action: 'details',
      id: report.id,
      version: report.version,
      details: report.details,
    })
  ).json()) as Report
  await api(
    owner.token,
    { action: 'details', id: report.id, version: report.version, details: report.details },
    409,
  )
  report = updated
  const imageBrowser = await chromium.launch()
  const imagePage = await imageBrowser.newPage({ viewport: { width: 640, height: 360 } })
  await imagePage.setContent(
    '<html lang="es"><body style="background:#eef1e8;font:24px Arial;padding:40px;color:#234b3b"><h1>Documentación de obra</h1><p>Imagen de prueba funcional · Emplazamiento</p></body></html>',
  )
  const image = await imagePage.screenshot()
  const plan = await imagePage.pdf({ format: 'A4' })
  await imageBrowser.close()
  const form = new FormData()
  form.set('reportId', report.id)
  form.set('version', String(report.version))
  form.set('file', new File([image], 'imagen-de-obra.png', { type: 'image/png' }))
  const upload = await fetch(`${origin}/api/upload`, {
    method: 'POST',
    headers: { Origin: origin, Authorization: `Bearer ${owner.token}` },
    body: form,
  })
  assert.equal(upload.status, 200, 'upload')
  report = (await upload.json()) as Report
  const file = report.attachments[0]
  assert(file)
  uploadedPaths.push(file.path)
  const forbidden = await other.client.storage.from('report-files').download(file.path)
  assert(forbidden.error, 'cross-tenant file download must fail')
  report = (await (
    await api(owner.token, {
      action: 'attachment',
      id: report.id,
      version: report.version,
      attachment: {
        ...file,
        sectionId: 'emplazamiento',
        caption: 'Imagen incorporada al apartado de emplazamiento.',
        includeInPublication: true,
      },
    })
  ).json()) as Report
  if (process.env.VERIFY_IMAGE === '1') {
    const planForm = new FormData()
    planForm.set('reportId', report.id)
    planForm.set('version', String(report.version))
    planForm.set('file', new File([plan], 'plano-de-prueba.pdf', { type: 'application/pdf' }))
    const planUpload = await fetch(`${origin}/api/upload`, {
      method: 'POST',
      headers: { Origin: origin, Authorization: `Bearer ${owner.token}` },
      body: planForm,
    })
    assert.equal(planUpload.status, 200)
    report = (await planUpload.json()) as Report
    const drawing = report.attachments.at(-1)
    assert(drawing)
    uploadedPaths.push(drawing.path)
    await api(owner.token, {
      action: 'generate-image',
      id: report.id,
      version: report.version,
      image: {
        prompt:
          'Genera una vista arquitectónica axonométrica de un andamio multidireccional frente a una fachada de 24 m de longitud y 18 m de altura, en un entorno urbano neutro. Las referencias adjuntas son sintéticas y sirven solo para una prueba del flujo de edición. Sin texto ni marcas.',
        baseImageId: file.id,
        sourceIds: [drawing.id],
        sectionId: 'emplazamiento',
        aspect: 'landscape',
      },
    })
    await processNextJob()
    const result = (await (await api(owner.token, { action: 'get', id: report.id })).json()) as {
      report: Report
      jobs: { status: string; imageResult?: { path: string } }[]
    }
    const generated = result.jobs[0]?.imageResult
    if (generated) uploadedPaths.push(generated.path)
    assert.equal(result.jobs[0]?.status, 'completed', 'real image generation must complete')
    report = result.report
    assert(report.attachments.some((a) => a.origin === 'ai' && !a.includeInPublication))
    process.stdout.write('PASS real OpenAI image editing with base image, PDF and prompt\n')
  }
  if (process.env.VERIFY_AI === '1') {
    await api(owner.token, {
      action: 'generate',
      id: report.id,
      version: report.version,
      sectionIds: ['objeto'],
    })
    await processNextJob()
    const envelope = (await (await api(owner.token, { action: 'get', id: report.id })).json()) as {
      report: Report
      jobs: { status: string }[]
    }
    assert.equal(envelope.jobs[0]?.status, 'completed', 'OpenAI generation must complete')
    assert.equal(envelope.report.sections[0]?.origin, 'ai')
    report = envelope.report
    process.stdout.write('PASS real OpenAI extraction and section generation\n')
  }
  for (const section of report.template.sections) {
    const existing = report.sections.find((s) => s.id === section.id)
    report = (await (
      await api(owner.token, {
        action: 'section',
        id: report.id,
        version: report.version,
        section: {
          id: section.id,
          title: section.title,
          blocks: existing?.blocks ?? [
            {
              type: 'paragraph',
              text: 'Contenido verificado durante la prueba funcional del sistema.',
            },
          ],
          sourceIds: [],
          warnings: [],
          reviewed: true,
          origin: existing?.origin ?? 'manual',
        },
      })
    ).json()) as Report
  }
  report = (await (
    await api(owner.token, { action: 'publish', id: report.id, version: report.version })
  ).json()) as Report
  assert(report.publication)
  const token = report.publication.token
  const sharedHtml = await fetch(`${origin}/informe/${token}`)
  assert.equal(sharedHtml.status, 200)
  assert((await sharedHtml.text()).includes('property="og:title"'))
  const og = await fetch(`${origin}/api/og/${token}`)
  assert.equal(og.status, 200)
  assert.equal(og.headers.get('content-type'), 'image/png')
  const ogBytes = Buffer.from(await og.arrayBuffer())
  assert.equal(ogBytes.readUInt32BE(16), 1200)
  assert.equal(ogBytes.readUInt32BE(20), 630)
  uploadedPaths.push(
    `${organizationId}/previews/${token}/og2-r${report.publication.version}.png`,
    `${organizationId}/previews/${token}/pdf1-r${report.publication.version}.pdf`,
  )
  const publication = await fetch(`${origin}/api/public/${token}`)
  assert.equal(publication.status, 200)
  const publicData = (await publication.json()) as {
    report: Report
    assetUrls: Record<string, string>
  }
  assert.notEqual(
    publicData.report.details.description,
    report.details.description,
    'raw input must stay private',
  )
  const imageResponse = await fetch(publicData.assetUrls[file.id] ?? '')
  assert.equal(imageResponse.status, 200, 'signed published file')
  const pdf = await fetch(`${origin}/api/public/${token}?pdf=1`)
  assert.equal(pdf.status, 200)
  assert.equal(
    Buffer.from(await pdf.arrayBuffer())
      .subarray(0, 5)
      .toString(),
    '%PDF-',
  )
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await page.goto(origin)
  await page.getByLabel('Correo electrónico').fill(owner.email)
  await page.getByLabel('Contraseña', { exact: true }).fill(owner.password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.getByRole('heading', { name: 'Informes', exact: true }).waitFor()
  await page.screenshot({ path: 'test-results/connected-library.png', fullPage: true })
  await page
    .getByRole('button', { name: /Buscar/ })
    .first()
    .click()
  await page.getByRole('textbox', { name: 'Buscar informes y secciones' }).fill('Arrieta')
  await page.getByRole('option').first().waitFor()
  await page.keyboard.press('Escape')
  await page.goto(`${origin}/informes/${report.id}?view=documento`)
  await page.locator('.report-document').waitFor()
  await page.screenshot({ path: 'test-results/connected-document.png', fullPage: true })
  await page.goto(`${origin}/informes/${report.id}?view=archivos`)
  await page.getByRole('button', { name: 'Usar como base' }).first().click()
  await page.getByLabel('Indicaciones (opcional)').waitFor()
  await page.evaluate(() => document.fonts.ready)
  assert(
    (await page.locator('body').evaluate((body) => getComputedStyle(body).fontFamily)).includes(
      'Geist',
    ),
  )
  assert.equal(await page.locator('.brand-symbol').count(), 0)
  await page.locator('[data-slot="app-shell-main"]').evaluate((main) => main.scrollTo(0, 0))
  await page.screenshot({ path: 'test-results/connected-image-studio.png', fullPage: true })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(`${origin}/informes/nuevo`)
  await page.getByLabel('Nombre de la obra').waitFor()
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'mobile overflow',
  )
  await page.screenshot({ path: 'test-results/connected-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 320, height: 740 })
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    '320px overflow',
  )
  await api(owner.token, { action: 'revoke', id: report.id, version: report.version })
  assert.equal((await fetch(`${origin}/api/public/${token}`)).status, 404)
  assert.equal((await fetch(`${origin}/api/og/${token}`)).status, 404)
  assert.equal((await fetch(`${origin}/informe/${token}`)).status, 404)
  process.stdout.write(
    'PASS connected auth, RLS, stale-write conflict, upload, signed file, publication, PDF, revoke, desktop and mobile\n',
  )
} finally {
  await browser?.close()
  if (uploadedPaths.length)
    check(
      (await admin.storage.from('report-files').remove(uploadedPaths)).error,
      'cleanup_test_files',
    )
  for (const org of [organizationId, otherOrganizationId]) {
    for (const table of ['generation_jobs', 'publications', 'reports', 'templates', 'memberships'])
      check((await admin.from(table).delete().eq('organization_id', org)).error, `cleanup_${table}`)
    check((await admin.from('organizations').delete().eq('id', org)).error, 'cleanup_organization')
  }
  for (const userId of createdUsers)
    check((await admin.auth.admin.deleteUser(userId)).error, 'cleanup_test_user')
}
