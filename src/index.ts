import { Result, ok, err, trySync } from './result'

// ─── Domain ──────────────────────────────────────────────────────────────────

type User = { name: string; age: number; email: string }
type ValidationError = { field: string; message: string }

// ─── Validators ──────────────────────────────────────────────────────────────

const validateName = (v: unknown): Result<string, ValidationError> =>
  typeof v === 'string' && v.trim().length > 0
    ? ok(v.trim())
    : err({ field: 'name', message: 'required' })

const validateAge = (v: unknown): Result<number, ValidationError> =>
  typeof v === 'number' && v >= 0 && v < 150
    ? ok(v)
    : err({ field: 'age', message: 'must be 0–150' })

const validateEmail = (v: unknown): Result<string, ValidationError> =>
  typeof v === 'string' && v.includes('@')
    ? ok(v)
    : err({ field: 'email', message: 'invalid' })

// ─── Composition ─────────────────────────────────────────────────────────────
//
// Two patterns on display:
//
//   collect — accumulates ALL errors (impossible with throw)
//   if (!x.ok) return x — manual error propagation (what ? would replace)

const parseUser = (raw: string): Result<User, Error | ValidationError[]> => {
  const parsed = trySync(() => JSON.parse(raw))
  if (!parsed.ok) return parsed

  const name  = validateName(parsed.value.name)
  const age   = validateAge(parsed.value.age)
  const email = validateEmail(parsed.value.email)

  if (!name.ok || !age.ok || !email.ok) {
    return err([name, age, email].flatMap(r => r.ok ? [] : [r.error]))
  }

  return ok({ name: name.value, age: age.value, email: email.value })
}

// ─── Usage ───────────────────────────────────────────────────────────────────

console.log(parseUser('{"name":"Ada","age":36,"email":"ada@babbage.io"}'))
// { ok: true, value: { name: 'Ada', age: 36, email: 'ada@babbage.io' } }

console.log(parseUser('{"name":"","age":999,"email":"notanemail"}'))
// { ok: false, error: [ {field:'name',...}, {field:'age',...}, {field:'email',...} ] }
// all three errors — not just the first

console.log(parseUser('not json'))
// { ok: false, error: SyntaxError: ... }
