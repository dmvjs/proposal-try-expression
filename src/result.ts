export type Ok<T>  = { readonly ok: true;  readonly value: T }
export type Err<E> = { readonly ok: false; readonly error: E }
export type Result<T, E = Error> = Ok<T> | Err<E>

export const ok  = <T>(value: T): Ok<T>  => ({ ok: true,  value })
export const err = <E>(error: E): Err<E> => ({ ok: false, error })

export const map = <T, U, E>(r: Result<T, E>, fn: (v: T) => U): Result<U, E> =>
  r.ok ? ok(fn(r.value)) : r

export const flatMap = <T, U, E>(r: Result<T, E>, fn: (v: T) => Result<U, E>): Result<U, E> =>
  r.ok ? fn(r.value) : r

export const mapErr = <T, E, F>(r: Result<T, E>, fn: (e: E) => F): Result<T, F> =>
  r.ok ? r : err(fn(r.error))

// Wraps a throwing function.
export const trySync = <T>(fn: () => T): Result<T, Error> => {
  try   { return ok(fn()) }
  catch (e) { return err(e instanceof Error ? e : new Error(String(e))) }
}

// Wraps a rejecting async function.
export const tryAsync = async <T>(fn: () => Promise<T>): Promise<Result<T, Error>> => {
  try   { return ok(await fn()) }
  catch (e) { return err(e instanceof Error ? e : new Error(String(e))) }
}

// Stops at the first error.
export const all = <T, E>(results: Result<T, E>[]): Result<T[], E> => {
  const values: T[] = []
  for (const r of results) {
    if (!r.ok) return r
    values.push(r.value)
  }
  return ok(values)
}

// Accumulates all errors.
export const collect = <T, E>(results: Result<T, E>[]): Result<T[], E[]> => {
  const values: T[] = []
  const errors: E[] = []
  for (const r of results) {
    r.ok ? values.push(r.value) : errors.push(r.error)
  }
  return errors.length > 0 ? err(errors) : ok(values)
}

// Generator-based propagation — userland stand-in for the ? operator.
//
//   run(function* () {       // what this looks like today
//     const a = yield f()
//     const b = yield g(a)
//     return h(b)
//   })
//
//   const a = f()?           // what TC39 should make possible
//   const b = g(a)?
//   return h(b)
export function run<T, E>(gen: () => Generator<Result<unknown, E>, T, unknown>): Result<T, E> {
  const iter = gen()
  const step = (input?: unknown): Result<T, E> => {
    const next = iter.next(input)
    if (next.done) return ok(next.value)
    const r = next.value
    return r.ok ? step(r.value) : r
  }
  return step()
}
