import { AuthError, type AuthErrorCode } from '@doscientos/auth-core'

const messages: Partial<Record<AuthErrorCode, string>> = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  email_not_confirmed: 'Confirma tu correo antes de entrar. Revisa tu bandeja de entrada.',
  weak_password: 'Elige una contraseña más segura.',
  rate_limited: 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
  network_error: 'No hay conexión con el servidor. Comprueba tu red y vuelve a intentarlo.',
}
export function authMessage(error: unknown, fallback: string): Error {
  return new Error((error instanceof AuthError && messages[error.code]) || fallback)
}
