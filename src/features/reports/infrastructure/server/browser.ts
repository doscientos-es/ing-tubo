import { chromium, type Browser } from 'playwright'

const renderTimeout = 60_000
let queue: Promise<unknown> = Promise.resolve()

async function render<T>(work: (browser: Browser) => Promise<T>): Promise<T> {
  const browser = await chromium.launch({ headless: true })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      work(browser),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('RENDER_TIMEOUT')), renderTimeout)
      }),
    ])
  } finally {
    clearTimeout(timer)
    await browser.close()
  }
}
/** Runs one Chromium at a time: it is the largest memory use of the service. */
export function withBrowser<T>(work: (browser: Browser) => Promise<T>): Promise<T> {
  const result = queue.then(() => render(work))
  queue = result.catch(() => undefined)
  return result
}
