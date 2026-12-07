/**
 * A request body as `multipart/form-data`, for a request that carries a file. Nested values use
 * Laravel's bracket notation (`referral[doctor_id]`, `items[0][test_item_id]`), which Laravel
 * reads back as the same nested array a JSON body gives, so validation error keys
 * (`items.0.test_item_id`) don't change.
 *
 * - `true` / `false` go as `1` / `0`: Laravel's `boolean` rule refuses "true" / "false".
 * - `null` goes as "", which Laravel's `ConvertEmptyStringsToNull` turns back into null.
 * - `undefined` is left out, as in JSON.
 * - A `File` or `Blob` goes as a file part.
 * - An empty object or array sends nothing (Laravel then sees the key as missing).
 */
export function toFormData(body: Record<string, unknown>): FormData {
  const formData = new FormData()
  for (const [key, value] of Object.entries(body)) {
    append(formData, key, value)
  }
  return formData
}

function append(formData: FormData, name: string, value: unknown): void {
  if (value === undefined) {
    return
  }
  if (value === null) {
    formData.append(name, "")
    return
  }
  if (value instanceof Blob) {
    formData.append(name, value)
    return
  }
  if (typeof value === "boolean") {
    formData.append(name, value ? "1" : "0")
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => append(formData, `${name}[${index}]`, item))
    return
  }
  if (typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      append(formData, `${name}[${key}]`, item)
    }
    return
  }
  formData.append(name, String(value))
}
