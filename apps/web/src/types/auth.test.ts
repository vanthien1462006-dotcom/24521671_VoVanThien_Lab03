import { describe, expect, it } from 'vitest'
import { CredentialSchema, RegistrationSchema } from './auth.ts'

const validCredential = { email: 'sample@example.com', password: 'correct-horse' }

describe('CredentialSchema', () => {
  it('accepts a valid email and password', () => {
    expect(CredentialSchema.safeParse(validCredential).success).toBe(true)
  })

  it('rejects an empty object', () => {
    expect(CredentialSchema.safeParse({}).success).toBe(false)
  })

  it('rejects an empty email and an empty password', () => {
    expect(CredentialSchema.safeParse({ email: '', password: '' }).success).toBe(false)
  })

  it('rejects a malformed email', () => {
    const result = CredentialSchema.safeParse({ ...validCredential, email: 'not-an-email' })
    expect(result.success).toBe(false)
  })

  it('rejects a password shorter than 8 characters', () => {
    const result = CredentialSchema.safeParse({ ...validCredential, password: '1234567' })
    expect(result.success).toBe(false)
  })

  it('accepts passwords of exactly 8 and 128 characters and rejects 129', () => {
    expect(CredentialSchema.safeParse({ ...validCredential, password: 'a'.repeat(8) }).success).toBe(true)
    expect(CredentialSchema.safeParse({ ...validCredential, password: 'a'.repeat(128) }).success).toBe(true)
    expect(CredentialSchema.safeParse({ ...validCredential, password: 'a'.repeat(129) }).success).toBe(false)
  })

  it('rejects an extra key', () => {
    const result = CredentialSchema.safeParse({ ...validCredential, role: 'admin' })
    expect(result.success).toBe(false)
  })
})

describe('RegistrationSchema', () => {
  const validRegistration = { ...validCredential, username: 'sample_user_01' }

  it('accepts a valid registration', () => {
    expect(RegistrationSchema.safeParse(validRegistration).success).toBe(true)
  })

  it('rejects a missing username', () => {
    expect(RegistrationSchema.safeParse(validCredential).success).toBe(false)
  })

  it('rejects usernames outside 3-24 characters', () => {
    expect(RegistrationSchema.safeParse({ ...validRegistration, username: 'ab' }).success).toBe(false)
    expect(RegistrationSchema.safeParse({ ...validRegistration, username: 'abc' }).success).toBe(true)
    expect(RegistrationSchema.safeParse({ ...validRegistration, username: 'a'.repeat(24) }).success).toBe(true)
    expect(RegistrationSchema.safeParse({ ...validRegistration, username: 'a'.repeat(25) }).success).toBe(false)
  })

  it('rejects uppercase letters, spaces and symbols in the username', () => {
    for (const username of ['Sample', 'sam ple', 'sample-user', 'sample!']) {
      expect(RegistrationSchema.safeParse({ ...validRegistration, username }).success).toBe(false)
    }
  })

  it('rejects an extra key', () => {
    const result = RegistrationSchema.safeParse({ ...validRegistration, admin: true })
    expect(result.success).toBe(false)
  })
})
