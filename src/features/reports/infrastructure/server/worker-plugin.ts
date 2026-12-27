import { definePlugin } from 'nitro'

import { runWorker } from './worker'

export default definePlugin(() => {
  if (process.env.ING_TUBO_WORKER === '1') void runWorker()
})
