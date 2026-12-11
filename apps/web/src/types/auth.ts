import * as z from 'zod/v4'

export const CredentialSchema = z
  .object({
    email: z.email(),
    password: z.string().min(8).max(128),
  })
  .strict()

export const RegistrationSchema = z
  .object({
    email: z.email(),
    password: z.string().min(8).max(128),
    username: z
      .string()
      .min(3)
      .max(24)
      .regex(/^[a-z0-9_]+$/),
  })
  .strict()

export type CredentialInput = z.infer<typeof CredentialSchema>
export type RegistrationInput = z.infer<typeof RegistrationSchema>
