import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

import { createReport, jobSchema } from '../../domain/report'
import { initialTemplate } from '../../domain/template'
import { testOrganization, type Context } from './context'
import { executeImageJob } from './image-generation'
import { testFiles, testTransaction } from './test-store'

const png = new Uint8Array(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlWQAAAAASUVORK5CYII=',
    'base64',
  ),
)
const reportId = '20ab02c5-e80a-460f-a846-6a03a27e61bd'
const baseId = 'c301624f-c15e-417d-a8d1-b55513f1cb3a'
const ctx: Context = {
  test: true,
  organizationId: testOrganization,
  userId: '',
  role: 'owner',
  db: null,
}
function fixture() {
  const report = createReport(
    {
      title: 'Obra de prueba',
      client: 'Cliente de prueba',
      reference: 'TEST',
      location: 'Bilbao',
      description: 'Datos sintéticos para probar la generación de imágenes.',
      scaffold: 'Multidireccional',
      height: '18 m',
      length: '24 m',
      technician: '',
      observations: '',
    },
    initialTemplate,
    reportId,
    new Date().toISOString(),
  )
  report.attachments.push({
    id: baseId,
    path: `${testOrganization}/reports/${reportId}/${baseId}`,
    mime: 'image/png',
    name: 'ubicacion.png',
    size: png.length,
    purpose: 'photo',
    sectionId: '',
    caption: '',
    includeInPublication: false,
  })
  const job = jobSchema.parse({
    id: '8636859e-770c-49cc-a903-e3ed2eaf029e',
    reportId,
    kind: 'image',
    image: {
      baseImageId: baseId,
      prompt: 'Coloca el andamio frente a la fachada.',
      sourceIds: [],
      sectionId: 'emplazamiento',
      aspect: 'landscape',
    },
    expectedVersion: 1,
    sectionIds: [],
    status: 'running',
    completed: 0,
    total: 1,
    error: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })
  return { report, job }
}
beforeEach(async () => {
  vi.stubEnv('NODE_ENV', 'test')
  vi.stubEnv('OPENAI_API_KEY', 'unit-test-key')
  vi.stubEnv('AI_IMAGE_MODEL', 'image-test-model')
  vi.stubEnv('AI_IMAGE_DRIVER_MODEL', 'driver-test-model')
  testFiles.clear()
  await testTransaction((s) => {
    s.reports = []
    s.jobs = []
  })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
describe('image generation persistence', () => {
  it('creates a separate private image, keeps the original and uses the selected base', async () => {
    const { report, job } = fixture()
    await testTransaction((s) => {
      s.reports.push(report)
      s.jobs.push(job)
    })
    testFiles.set(baseId, png)
    const fetch = vi.fn().mockResolvedValue(
      Response.json({
        id: 'resp_test',
        status: 'completed',
        output: [{ type: 'image_generation_call', result: Buffer.from(png).toString('base64') }],
      }),
    )
    vi.stubGlobal('fetch', fetch)
    await executeImageJob(ctx, report, job)
    const request = JSON.parse(fetch.mock.calls[0]?.[1].body) as {
      background: boolean
      input: { content: { type: string }[] }[]
    }
    expect(request.background).toBe(true)
    expect(request.input[0]?.content.some((part) => part.type === 'input_image')).toBe(true)
    const saved = await testTransaction((s) => s.reports[0])
    expect(saved?.attachments).toHaveLength(2)
    expect(saved?.attachments[1]).toMatchObject({
      origin: 'ai',
      includeInPublication: false,
      sectionId: 'emplazamiento',
    })
    expect(testFiles.get(baseId)).toEqual(png)
    expect(job.status).toBe('completed')
  })
  it('resumes a saved provider response without generating another image request', async () => {
    const { report, job } = fixture()
    job.responseId = 'resp_previous'
    await testTransaction((s) => {
      s.reports.push(report)
      s.jobs.push(job)
    })
    const fetch = vi.fn().mockResolvedValue(
      Response.json({
        id: 'resp_previous',
        status: 'completed',
        output: [{ type: 'image_generation_call', result: Buffer.from(png).toString('base64') }],
      }),
    )
    vi.stubGlobal('fetch', fetch)
    await executeImageJob(ctx, report, job)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0]?.[0]).toBe('https://api.openai.com/v1/responses/resp_previous')
    expect(fetch.mock.calls[0]?.[1].method).toBe('GET')
  })
})
