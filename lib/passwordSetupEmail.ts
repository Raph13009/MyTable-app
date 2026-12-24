import { emailLayout, sendEmail } from '@/lib/email'
import { getBaseUrl } from '@/lib/utils'
import { normalizeAuthEmail } from '@/lib/authUsers'

type GenerateLinkClient = {
  auth: {
    admin: {
      generateLink: (params: {
        type: 'recovery'
        email: string
        options?: { redirectTo?: string }
      }) => Promise<{
        data: {
          properties?: {
            hashed_token?: string
            action_link?: string
          } | null
        } | null
        error: { message: string } | null
      }>
    }
  }
}

export function safeInternalPath(next: string | null | undefined, fallback: string): string {
  if (!next) return fallback
  if (!next.startsWith('/') || next.startsWith('//')) return fallback
  return next
}

export function buildPasswordSetupPath(next?: string | null): string {
  const destination = safeInternalPath(next, '/dashboard')
  return `/auth/reset-password?next=${encodeURIComponent(destination)}`
}

export function buildPasswordSetupConfirmUrl(options: {
  hashedToken: string
  next?: string | null
  baseUrl?: string
}): string {
  const baseUrl = getBaseUrl(options.baseUrl)
  const next = buildPasswordSetupPath(options.next)
  const params = new URLSearchParams({
    token_hash: options.hashedToken,
    type: 'recovery',
    next,
  })
  return `${baseUrl}/auth/confirm?${params.toString()}`
}

export async function sendPasswordSetupEmail(options: {
  supabase: GenerateLinkClient
  email: string
  next?: string | null
  baseUrl?: string
}): Promise<void> {
  const email = normalizeAuthEmail(options.email)
  const nextPath = buildPasswordSetupPath(options.next)
  const redirectTo = `${getBaseUrl(options.baseUrl)}${nextPath}`

  const { data, error } = await options.supabase.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo },
  })

  if (error) {
    throw new Error(error.message)
  }

  const hashedToken = data?.properties?.hashed_token
  if (!hashedToken) {
    throw new Error('Password setup link was not generated')
  }

  const setupUrl = buildPasswordSetupConfirmUrl({
    hashedToken,
    next: options.next,
    baseUrl: options.baseUrl,
  })

  const html = emailLayout({
    title: 'Créez votre mot de passe MyTable',
    content: `
      <p>Bonjour,</p>
      <p>Cliquez sur le bouton ci-dessous pour créer ou réinitialiser votre mot de passe MyTable.</p>
      <p>Ce lien est personnel et expire rapidement. Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email.</p>
    `,
    cta: {
      text: 'Créer mon mot de passe',
      url: setupUrl,
      variant: 'yellow',
    },
    baseUrl: options.baseUrl,
  })

  await sendEmail({
    to: email,
    subject: 'Créez votre mot de passe MyTable',
    html,
  })
}
