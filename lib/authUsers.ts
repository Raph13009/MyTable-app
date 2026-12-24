import type { User } from '@supabase/supabase-js'

type AdminAuthClient = {
  auth: {
    admin: {
      listUsers: (params?: { page?: number; perPage?: number }) => Promise<{
        data: { users: User[] }
        error: { message: string } | null
      }>
      createUser: (attributes: {
        email: string
        email_confirm?: boolean
      }) => Promise<{
        data: { user: User | null }
        error: { message: string } | null
      }>
    }
  }
}

const LIST_USERS_PER_PAGE = 200
const LIST_USERS_MAX_PAGES = 50

export function normalizeAuthEmail(email: string): string {
  return email.toLowerCase().trim()
}

export async function findAuthUserByEmail(
  supabase: AdminAuthClient,
  email: string
): Promise<User | null> {
  const normalized = normalizeAuthEmail(email)
  if (!normalized) return null

  for (let page = 1; page <= LIST_USERS_MAX_PAGES; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: LIST_USERS_PER_PAGE,
    })
    if (error) {
      throw new Error(error.message)
    }

    const users = data?.users || []
    const found = users.find(
      (user) => normalizeAuthEmail(user.email || '') === normalized
    )
    if (found) return found
    if (users.length < LIST_USERS_PER_PAGE) return null
  }

  return null
}

export async function ensureAuthUserByEmail(
  supabase: AdminAuthClient,
  email: string
): Promise<User> {
  const normalized = normalizeAuthEmail(email)
  const existing = await findAuthUserByEmail(supabase, normalized)
  if (existing) return existing

  const { data, error } = await supabase.auth.admin.createUser({
    email: normalized,
    email_confirm: true,
  })

  if (data?.user) return data.user

  const message = error?.message || ''
  if (
    message.toLowerCase().includes('already registered') ||
    message.toLowerCase().includes('already exists')
  ) {
    const createdMeanwhile = await findAuthUserByEmail(supabase, normalized)
    if (createdMeanwhile) return createdMeanwhile
  }

  throw new Error(message || 'Unable to create auth user')
}
