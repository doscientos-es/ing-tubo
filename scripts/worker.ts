import { processNextJob } from '../src/features/reports/infrastructure/server/generation'

let stopping = false
process.on('SIGTERM', () => {
  stopping = true
})
process.on('SIGINT', () => {
  stopping = true
})
process.stdout.write('ING-TUBO worker ready\n')
while (!stopping) {
  try {
    if (await processNextJob()) continue
  } catch {
    process.stderr.write('Worker could not process a job; retrying shortly.\n')
  }
  await new Promise((done) => setTimeout(done, 2000))
}
