export function config() {
  return {
    test: process.env.NODE_ENV === 'test' && process.env.ING_TUBO_TEST_ADAPTER === '1',
    url: process.env.VITE_SUPABASE_URL ?? '',
    key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
    serviceKey: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    origin: process.env.APP_ORIGIN ?? 'http://localhost:3000',
    ai: Boolean(process.env.OPENAI_API_KEY && process.env.AI_MODEL),
    imageAi: Boolean(
      process.env.OPENAI_API_KEY && process.env.AI_IMAGE_MODEL && process.env.AI_IMAGE_DRIVER_MODEL,
    ),
    email: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL),
  }
}
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message)
  }
}
export function apiError(error: unknown): Response {
  if (error instanceof AppError)
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { 'Cache-Control': 'no-store' } },
    )
  process.stderr.write(
    `ING-TUBO request failed: ${error instanceof Error ? error.name : 'UnknownError'}\n`,
  )
  return Response.json(
    { error: 'No se ha podido completar la operación. Vuelve a intentarlo.' },
    { status: 500 },
  )
}
export function checkOrigin(request: Request) {
  if (request.headers.get('origin') !== new URL(config().origin).origin)
    throw new AppError('Origen de la petición no permitido.', 403)
}
