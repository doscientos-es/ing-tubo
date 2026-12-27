import { randomUUID } from 'node:crypto'

import { assertSafeFilePath, buildFilePath, validateFile } from '@doscientos/files-core'
import { createSupabaseFileStorage } from '@doscientos/files-supabase'

import type { Attachment, Report } from '../../domain/report'
import { AppError } from './config'
import { database, type Context } from './context'
import { testFiles } from './test-store'

export const bucket = 'report-files'
export const fileLimit = 20 * 1024 * 1024
const allowedTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
]
function checkScope(ctx: Context, file: Attachment) {
  assertSafeFilePath(file.path)
  const parts = file.path.split('/')
  if (
    parts.length !== 4 ||
    parts[0] !== ctx.organizationId ||
    parts[1] !== 'reports' ||
    parts[3] !== file.id ||
    !allowedTypes.includes(file.mime)
  )
    throw new AppError('Archivo no autorizado.', 403)
}
function verifySignature(bytes: Uint8Array, mime: string) {
  const starts = (...values: number[]) => values.every((v, i) => bytes[i] === v)
  if (mime === 'application/pdf') return starts(37, 80, 68, 70, 45)
  if (mime === 'image/png') return starts(137, 80, 78, 71, 13, 10, 26, 10)
  if (mime === 'image/jpeg') return starts(255, 216, 255)
  if (mime === 'image/webp')
    return starts(82, 73, 70, 70) && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  return !bytes.slice(0, 1000).includes(0)
}
export async function uploadFile(ctx: Context, report: Report, file: File): Promise<Attachment> {
  if (
    report.attachments.length >= 40 ||
    report.attachments.reduce((n, a) => n + a.size, 0) + file.size > 60 * 1024 * 1024
  )
    throw new AppError('El expediente admite hasta 40 archivos y 60 MB en total.')
  const validation = validateFile(
    { name: file.name, size: file.size, type: file.type },
    { maxSize: fileLimit, allowedTypes, requireSize: true, requireType: true, allowEmpty: false },
  )
  if (!validation.valid) throw new AppError('Usa un PDF, PNG, JPG, WebP, TXT o CSV de hasta 20 MB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!verifySignature(bytes, file.type))
    throw new AppError('El contenido del archivo no corresponde a su formato.')
  const id = randomUUID()
  const path = buildFilePath({
    scope: ctx.organizationId,
    entity: 'reports',
    entityId: report.id,
    filename: id,
  })
  if (ctx.test) {
    testFiles.set(id, bytes)
  } else
    await createSupabaseFileStorage(database(ctx), { bucket }).upload({
      path,
      body: bytes,
      contentType: file.type,
      upsert: false,
    })
  return {
    id,
    path,
    name: file.name.slice(0, 240),
    mime: file.type,
    size: file.size,
    sectionId: '',
    caption: '',
    purpose: file.type.startsWith('image/') ? 'photo' : 'reference',
    includeInPublication: false,
  }
}
export async function removeUploadedFile(ctx: Context, file: Attachment) {
  checkScope(ctx, file)
  if (ctx.test) testFiles.delete(file.id)
  else await createSupabaseFileStorage(database(ctx), { bucket }).remove(file.path)
}
export async function readAttachment(ctx: Context, file: Attachment): Promise<Uint8Array> {
  checkScope(ctx, file)
  if (ctx.test) {
    const bytes = testFiles.get(file.id)
    if (!bytes) throw new AppError('Archivo no encontrado.', 404)
    return bytes
  }
  const download = await createSupabaseFileStorage(database(ctx), { bucket }).download(file.path)
  return download.body instanceof Blob
    ? new Uint8Array(await download.body.arrayBuffer())
    : new Uint8Array(download.body)
}
export async function assetUrls(
  ctx: Context,
  report: Report,
  shareToken?: string,
): Promise<Record<string, string>> {
  const entries = await Promise.all(
    report.attachments.map(async (file) => {
      checkScope(ctx, file)
      if (ctx.test)
        return [
          file.id,
          `/api/files/${file.id}?report=${report.id}${shareToken ? `&share=${shareToken}` : ''}`,
        ] as const
      const result = await createSupabaseFileStorage(database(ctx), { bucket }).getDownloadUrl(
        file.path,
        { expiresIn: 600 },
      )
      return [file.id, result.url] as const
    }),
  )
  return Object.fromEntries(entries)
}
