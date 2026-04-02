# `try` Expressions

**Stage:** 0
**Champion:** Seeking

---

## Problem

A function's ability to throw is invisible at the call site. The compiler cannot enforce handling. Errors escape silently into the runtime.

```js
const data = JSON.parse(raw)   // throws? unknown
const user = getUser(data.id)  // throws? unknown
```

`try/catch` is a statement. It cannot compose, return a value, or accumulate multiple failures. Everything built on top of it — defensive programming, error monitoring services, unhandled rejection handlers — is scaffolding around a missing primitive.

---

## Proposal

`try` as an expression evaluates its operand and returns the outcome as a value. It never throws.

```js
const result = try JSON.parse(raw)
// { ok: true,  value: <parsed> }
// { ok: false, error: <SyntaxError> }
```

The result is a plain object. No class, no global. TypeScript narrows it via the `ok` discriminant.

---

## Before / After

**Today** — the first error surfaces. The rest are hidden. The caller may not know any error is possible.

```js
function parseUser(raw) {
  const data = JSON.parse(raw)
  if (!data.name)  throw new Error('name required')
  if (data.age < 0) throw new Error('invalid age')
  return data
}

try {
  parseUser('{"name":"","age":-1}')
} catch (e) {
  console.error(e.message) // "name required" — age error never seen
}
```

**With this proposal** — errors are values. All failures surface. The caller cannot ignore the result.

```js
function parseUser(raw) {
  const parsed = try JSON.parse(raw)
  if (!parsed.ok) return parsed

  const name  = validateName(parsed.value.name)
  const age   = validateAge(parsed.value.age)

  if (!name.ok || !age.ok) {
    return { ok: false, error: [name, age].flatMap(r => r.ok ? [] : [r.error]) }
  }

  return { ok: true, value: { name: name.value, age: age.value } }
}

const result = parseUser('{"name":"","age":-1}')
if (!result.ok) console.error(result.error)
// [{ field: 'name', message: 'required' }, { field: 'age', message: 'invalid' }]
// both errors — not just the first
```

---

## Semantics

### Grammar

```
UnaryExpression :
  try AssignmentExpression   ← new
  delete UnaryExpression
  void UnaryExpression
  ...
```

### Evaluation

```
TryExpression : try AssignmentExpression

1. Let completion be Completion(Evaluation of AssignmentExpression).
2. If completion is a normal completion, return:
     { ok: true,  value: completion.[[Value]] }
3. If completion is a throw completion, return:
     { ok: false, error: completion.[[Value]] }

Result properties are non-writable, non-configurable, enumerable.
A try expression always produces a normal completion.
```

---

## Async

Inside an `async` function, `await` causes a rejected Promise to throw synchronously. `try` catches it.

```js
async function getUser(id) {
  const res  = try (await fetch(`/users/${id}`))
  if (!res.ok) return res

  const json = try (await res.value.json())
  if (!json.ok) return json

  return { ok: true, value: json.value }
}
```

No special-casing of thenables. Evaluation order is explicit.

---

## Prior Art

| Language | Construct |
|---|---|
| Swift | `try?` — expression returning `Optional` |
| Rust | `Result<T, E>` + `?` propagation operator |
| Go | `(value, error)` multiple return |

---

## Open Questions

1. **Property writability.** Non-writable proposed above. Is frozen preferred?
2. **Null prototype.** `Object.create(null)` vs `%Object.prototype%`?
3. **Propagation syntax.** A postfix `?` for early-return propagation is the natural follow-on. Separate proposal.

---

## V8 Prototype

A working implementation runs in V8 behind `--harmony-try-expression`.

```sh
git clone https://github.com/dmvjs/v8 try-expression-v8 --branch harmony-try-expression --depth 1
cd try-expression-v8
# gclient sync, then:
python3 tools/dev/gm.py arm64.debug d8   # or x64.debug on Intel
out/arm64.debug/d8 --harmony-try-expression -e \
  'print(JSON.stringify(try JSON.parse("bad")))'
# {"ok":false,"error":{}}
```

## Reference Implementation

[`src/result.ts`](./src/result.ts) — userland Result type with composition primitives and a generator-based propagation workaround (`run`) that shows what the follow-on `?` operator would replace.

```
npm run dev
```
