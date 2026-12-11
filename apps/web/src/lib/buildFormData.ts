export type FormValue = string | Blob | undefined

/**
 * Builds a native FormData for a multipart request. The caller must not set a
 * Content-Type header: the browser adds it with the correct boundary.
 */
export function buildFormData(fields: Record<string, FormValue>): FormData {
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined) {
      form.append(name, value)
    }
  }
  if ([...form.keys()].length === 0) {
    throw new Error('buildFormData needs at least one field with a value')
  }
  return form
}
