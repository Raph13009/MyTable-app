import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ensureAuthUserByEmail,
  findAuthUserByEmail,
  normalizeAuthEmail,
} from '../authUsers'
import {
  buildPasswordSetupConfirmUrl,
  buildPasswordSetupPath,
  safeInternalPath,
} from '../passwordSetupEmail'

function createListUsersClient(pages: Array<Array<{ id: string; email: string }>>) {
  return {
    auth: {
      admin: {
        async listUsers({ page = 1 }: { page?: number; perPage?: number } = {}) {
          const users = pages[page - 1] || []
          return { data: { users: users as any }, error: null }
        },
        async createUser() {
          return { data: { user: null }, error: { message: 'not used' } }
        },
      },
    },
  }
}

describe('normalizeAuthEmail', () => {
  it('trims and lowercases', () => {
    assert.equal(normalizeAuthEmail('  Chef@Example.COM '), 'chef@example.com')
  })
})

describe('findAuthUserByEmail', () => {
  it('finds a user beyond the first page of auth users', async () => {
    const firstPage = Array.from({ length: 200 }, (_, index) => ({
      id: `user-${index}`,
      email: `user${index}@example.com`,
    }))
    const client = createListUsersClient([
      firstPage,
      [{ id: 'alex', email: 'ChefAlexRossi@outlook.fr' }],
    ])

    const user = await findAuthUserByEmail(client, 'chefalexrossi@outlook.fr')
    assert.equal(user?.id, 'alex')
  })

  it('returns null when the email is absent from every page', async () => {
    const client = createListUsersClient([
      [{ id: 'user-1', email: 'other@example.com' }],
    ])
    const user = await findAuthUserByEmail(client, 'missing@example.com')
    assert.equal(user, null)
  })
})

describe('ensureAuthUserByEmail', () => {
  it('creates a confirmed user when none exists', async () => {
    const created: Array<{ email: string; email_confirm?: boolean }> = []
    const client = {
      auth: {
        admin: {
          async listUsers() {
            return { data: { users: [] }, error: null }
          },
          async createUser(attributes: { email: string; email_confirm?: boolean }) {
            created.push(attributes)
            return {
              data: { user: { id: 'new-user', email: attributes.email } as any },
              error: null,
            }
          },
        },
      },
    }

    const user = await ensureAuthUserByEmail(client, 'Chef@Example.com')
    assert.equal(user.id, 'new-user')
    assert.deepEqual(created, [{ email: 'chef@example.com', email_confirm: true }])
  })
})

describe('password setup URLs', () => {
  it('rejects open redirects', () => {
    assert.equal(safeInternalPath('https://evil.example', '/dashboard'), '/dashboard')
    assert.equal(safeInternalPath('//evil.example', '/dashboard'), '/dashboard')
    assert.equal(safeInternalPath('/chat/abc', '/dashboard'), '/chat/abc')
  })

  it('builds a confirm URL that lands on the reset page', () => {
    const url = buildPasswordSetupConfirmUrl({
      hashedToken: 'abc123',
      next: '/chat/conv-1',
      baseUrl: 'https://app.guidemytable.fr',
    })
    assert.equal(
      url,
      'https://app.guidemytable.fr/auth/confirm?token_hash=abc123&type=recovery&next=%2Fauth%2Freset-password%3Fnext%3D%252Fchat%252Fconv-1'
    )
    assert.equal(
      buildPasswordSetupPath('/chat/conv-1'),
      '/auth/reset-password?next=%2Fchat%2Fconv-1'
    )
  })
})
