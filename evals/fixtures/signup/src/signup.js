import { z } from 'zod'

const Signup = z.object({
  email: z.string(),
  password: z.string(),
})

/** Checks a sign-up form: `{ ok: true, data }`, or `{ ok: false, errors }` listing what's wrong. */
export function checkSignup(form) {
  const result = Signup.safeParse(form)
  if (result.success) return { ok: true, data: result.data }
  return { ok: false, errors: result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) }
}
