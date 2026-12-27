import { processNextJob } from './generation'

export async function runWorker() {
  let stopping = false
  const stop = () => {
    stopping = true
  }
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
  process.stdout.write('ING-TUBO worker ready\n')
  while (!stopping) {
    try {
      if (await processNextJob()) continue
    } catch {
      process.stderr.write('Worker could not process a job; retrying shortly.\n')
    }
    await new Promise((done) => setTimeout(done, 2000))
  }
}
