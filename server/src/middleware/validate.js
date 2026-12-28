export function isNonEmptyString(v, maxLen = 500) {
  return typeof v === "string" && v.trim().length > 0 && v.trim().length <= maxLen;
}

export function isValidEmail(v) {
  return typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}
