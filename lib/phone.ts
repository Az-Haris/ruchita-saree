export function toEnglishDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

/** Returns 01XXXXXXXXX, or null if this is not a Bangladeshi mobile number. */
export function normalizePhone(input: string): string | null {
  let digits = toEnglishDigits(input).replace(/[\s().-]/g, "");
  if (digits.startsWith("+88")) digits = digits.slice(3);
  else if (digits.startsWith("88")) digits = digits.slice(2);
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}
