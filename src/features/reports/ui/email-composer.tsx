import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  TextareaField,
  TextField,
} from '@doscientos/ui'
import { useMutation } from '@tanstack/react-query'
import { FileText, Mail, Send } from 'lucide-react'
import { useState } from 'react'

import { apiRequest } from '@/shared/lib/client'

import type { ReportDelivery } from '../domain/delivery'
import type { Report } from '../domain/report'
import { ErrorNotice, Saved } from './common'

export function EmailComposer({ report, onSent }: { report: Report; onSent: () => void }) {
  const [to, setTo] = useState('')
  const [subject, setSubject] = useState(`Informe ${report.details.reference}`.slice(0, 200))
  const [message, setMessage] = useState('')
  const [deliveryId, setDeliveryId] = useState(() => crypto.randomUUID())
  const mutation = useMutation({
    mutationFn: () =>
      apiRequest<ReportDelivery>({
        action: 'send-email',
        id: report.id,
        version: report.version,
        delivery: {
          deliveryId,
          publicationToken: report.publication?.token,
          to: [to],
          subject,
          message,
        },
      }),
    onSuccess: onSent,
  })
  const reset = () => {
    setDeliveryId(crypto.randomUUID())
    mutation.reset()
  }
  return (
    <Collapsible className="email-composer">
      <CollapsibleTrigger className="email-compose-trigger">
        <Mail size={16} aria-hidden />
        Enviar por correo
      </CollapsibleTrigger>
      <CollapsibleContent>
        <form
          className="email-compose-form"
          onSubmit={(event) => {
            event.preventDefault()
            mutation.mutate()
          }}
        >
          <TextField
            label="Para"
            type="email"
            placeholder="cliente@empresa.es"
            value={to}
            onChange={(value) => {
              setTo(value)
              reset()
            }}
            required
            disabled={mutation.isPending}
          />
          <TextField
            label="Asunto"
            value={subject}
            onChange={(value) => {
              setSubject(value)
              reset()
            }}
            maxLength={200}
            required
            disabled={mutation.isPending}
          />
          <TextareaField
            label="Mensaje (opcional)"
            value={message}
            onChange={(value) => {
              setMessage(value)
              reset()
            }}
            rows={2}
            maxLength={4000}
            disabled={mutation.isPending}
          />
          <div className="email-content-preview">
            <FileText size={28} aria-hidden />
            <div>
              <strong>{report.details.reference}</strong>
              <span>Enlace al informe + descarga PDF</span>
            </div>
          </div>
          {mutation.error && <ErrorNotice error={mutation.error} />}
          {mutation.isSuccess ? (
            <Saved>Enlace enviado a {to}</Saved>
          ) : (
            <Button type="submit" isPending={mutation.isPending}>
              <Send size={14} aria-hidden />
              Enviar enlace
            </Button>
          )}
        </form>
      </CollapsibleContent>
    </Collapsible>
  )
}
