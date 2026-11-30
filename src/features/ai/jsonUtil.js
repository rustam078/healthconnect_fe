// Is this string valid JSON? Empty/blank counts as valid (an optional field).
export function isValidJson(str) {
  if (!str || !str.trim()) return true
  try {
    JSON.parse(str)
    return true
  } catch {
    return false
  }
}

// An Ant Design Form rule that blocks saving until the field holds valid JSON.
export const jsonRule = {
  validator: (_, value) =>
    isValidJson(value) ? Promise.resolve() : Promise.reject(new Error('Invalid JSON — fix before saving')),
}

// Pretty-print a step's inputs object back to JSON text for editing.
export function toJsonText(value, fallback = '{}') {
  if (value == null) return fallback
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return fallback
  }
}

// Re-indent a JSON string so it reads nicely in the editor; leaves it untouched if it isn't valid JSON.
export function beautifyJson(str, fallback = '') {
  if (str == null || str === '') return fallback
  try {
    return JSON.stringify(JSON.parse(str), null, 2)
  } catch {
    return str
  }
}
