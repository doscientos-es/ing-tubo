import type { DeliveryInput, ReportDelivery } from '../../domain/delivery'
import type { GenerationJob, Report, Template } from '../../domain/report'
import { initialTemplate } from '../../domain/template'

type TestState = {
  reports: Report[]
  jobs: GenerationJob[]
  template: Template
  publications: Array<{ token: string; report: Report; active: boolean }>
  deliveries: Array<{ reportId: string; payload: DeliveryInput; delivery: ReportDelivery }>
}
const state: TestState = {
  reports: [],
  jobs: [],
  template: structuredClone(initialTemplate),
  publications: [],
  deliveries: [],
}
export const testFiles = new Map<string, Uint8Array>()
let queue: Promise<unknown> = Promise.resolve()
/** Isolated browser-test adapter. It cannot be enabled outside NODE_ENV=test. No disk persistence. */
export function testTransaction<T>(change: (state: TestState) => T | Promise<T>): Promise<T> {
  if (process.env.NODE_ENV !== 'test') throw new Error('Test adapter unavailable')
  const task = queue.then(() => change(state))
  queue = task.catch(() => undefined)
  return task.then((result) => structuredClone(result))
}
