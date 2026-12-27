import { describe, expect, it } from 'vitest'

import { deliveryInputSchema } from './delivery'
import { reportEmail } from './email-markup'

describe('report delivery', () => {
  it('rejects line breaks in subjects and invalid recipients', () => {
    const input = {
      deliveryId: '8ade29e8-0ee7-4361-b88a-c2ee20559c7b',
      publicationToken: 'c053687e-019c-49fb-a34a-bfafad95ff0e',
      to: ['cliente@example.invalid'],
      subject: 'Informe',
      message: '',
    }
    expect(deliveryInputSchema.safeParse(input).success).toBe(true)
    expect(
      deliveryInputSchema.safeParse({ ...input, subject: 'Informe\r\nBcc: other@example.invalid' })
        .success,
    ).toBe(false)
    expect(deliveryInputSchema.safeParse({ ...input, to: ['not-an-address'] }).success).toBe(false)
  })
  it('escapes user content and includes separate web and PDF destinations', () => {
    const email = reportEmail({
      title: '<script>title</script>',
      message: '<img src=x onerror=alert(1)>',
      reference: 'TEST-1',
      revision: 3,
      url: 'https://reports.example/informe/token',
    })
    expect(email.html).not.toContain('<script>')
    expect(email.html).toContain('&lt;img')
    expect(email.html).toContain('href="https://reports.example/informe/token"')
    expect(email.html).toContain('href="https://reports.example/api/public/token?pdf=1"')
  })
})
