import { describe, expect, it } from 'vitest'

import { renderReportMarkup } from './document-markup'
import { renderOgMarkup } from './og-markup'
import { createReport, publicationIssues, publicationSnapshot, templateSchema } from './report'
import { initialTemplate } from './template'

const details = {
  title: 'Obra de prueba',
  client: 'Cliente ficticio',
  reference: 'TEST-01',
  location: 'Emplazamiento ficticio',
  description: 'Descripción suficientemente extensa para el expediente de prueba.',
  scaffold: 'Multidireccional',
  height: '',
  length: '',
  observations: '',
  technician: 'Técnico de prueba',
}
function report() {
  return createReport(
    structuredClone(details),
    initialTemplate,
    '1b9ddbb3-6dd1-4ad9-bda3-81e950224266',
    '2027-01-01T10:00:00Z',
  )
}
describe('document lifecycle', () => {
  it('escapes share previews and excludes internal descriptions and unsafe image URLs', () => {
    const value = report()
    value.details.title = '<script>unsafe</script>'
    value.details.description = 'INTERNAL_CONTEXT_NOT_FOR_PREVIEW'
    const markup = renderOgMarkup(value, 'javascript:alert(1)')
    expect(markup).toContain('&lt;script&gt;')
    expect(markup).not.toContain('<script>')
    expect(markup).not.toContain('INTERNAL_CONTEXT_NOT_FOR_PREVIEW')
    expect(markup).not.toContain('javascript:')
  })
  it('keeps the original template after future changes', () => {
    const value = report()
    const template = structuredClone(initialTemplate)
    template.sections[0] = {
      ...template.sections[0],
      id: 'changed',
      title: 'Otro apartado',
      instructions: 'Otras instrucciones',
      layout: 'text',
      required: true,
    }
    expect(value.template.sections[0]?.id).toBe('objeto')
  })
  it('blocks publication without content, review, technician and resolved warnings', () => {
    const value = report()
    expect(publicationIssues(value).length).toBe(7)
    value.sections = value.template.sections.map((s) => ({
      id: s.id,
      title: s.title,
      blocks: [{ type: 'paragraph', text: 'Contenido verificado para este ejemplo.' }],
      reviewed: true,
      sourceIds: [],
      warnings: [],
      origin: 'manual',
    }))
    expect(publicationIssues(value)).toEqual([])
    const first = value.sections[0]
    if (first) {
      first.blocks = [{ type: 'paragraph', text: '   ' }]
      expect(publicationIssues(value).join(' ')).toContain('Completa')
      first.blocks = [{ type: 'paragraph', text: 'Contenido verificado.' }]
    }
    value.sections[0]?.warnings.push('Falta el plano')
    expect(publicationIssues(value).join(' ')).toContain('pendientes')
    value.details.technician = ''
    expect(publicationIssues(value).join(' ')).toContain('técnico')
  })
  it('publishes an independent copy without internal source files', () => {
    const value = report()
    value.attachments = [
      {
        id: 'a6e1571c-d046-46dc-b29a-1e490caf6332',
        name: 'Privado.pdf',
        mime: 'application/pdf',
        path: 'private',
        size: 10,
        sectionId: 'objeto',
        caption: '',
        purpose: 'reference',
        includeInPublication: false,
      },
    ]
    const snapshot = publicationSnapshot(value)
    value.details.title = 'Cambio del borrador'
    expect(snapshot.details.title).toBe('Obra de prueba')
    expect(snapshot.attachments).toEqual([])
  })
  it('rejects duplicate section identifiers', () => {
    const template = structuredClone(initialTemplate)
    template.sections.push({
      ...template.sections[0],
      id: 'objeto',
      title: 'Duplicado',
      instructions: 'Contenido',
      layout: 'text',
      required: true,
    })
    expect(templateSchema.safeParse(template).success).toBe(false)
  })
  it('escapes source text and excludes script URLs in both HTML and PDF markup', () => {
    const value = report()
    value.details.title = '<script>alert(1)</script>'
    value.sections = [
      {
        id: 'objeto',
        title: 'Objeto',
        blocks: [{ type: 'paragraph', text: '<img src=x onerror=alert(1)>' }],
        sourceIds: [],
        warnings: [],
        reviewed: false,
        origin: 'manual',
      },
    ]
    value.attachments = [
      {
        id: 'a6e1571c-d046-46dc-b29a-1e490caf6332',
        name: 'Imagen',
        mime: 'image/png',
        path: 'a',
        size: 1,
        sectionId: 'objeto',
        caption: '" onload="alert(1)',
        purpose: 'photo',
        includeInPublication: true,
      },
    ]
    const markup = renderReportMarkup(value, {
      'a6e1571c-d046-46dc-b29a-1e490caf6332': 'javascript:alert(1)',
    })
    expect(markup).not.toContain('<script>')
    expect(markup).not.toContain('src="javascript:')
    expect(markup).toContain('&lt;img')
    expect(markup).toContain('&quot; onload=')
  })
})
