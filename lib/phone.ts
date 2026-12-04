/**
 * Canadian phone normalization.
 *
 * Accepts common human formats: (416) 555-0123, 416-555-0123, 4165550123,
 * +1 416 555 0123, 1-416-555-0123, etc.
 *
 * Stores a canonical E.164-style Canadian number: +1XXXXXXXXXX.
 * Rejects numbers that are not 10 digits (or 11 starting with 1).
 */

export function normalizeCanadianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let national = digits;

  if (digits.length === 11 && digits.startsWith("1")) {
    national = digits.slice(1);
  } else if (digits.length !== 10) {
    return null;
  }

  // NANP basic validation: NXX NXX XXXX, where N is 2-9.
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(national)) {
    return null;
  }

  return `+1${national}`;
}

export function formatPhoneForDisplay(e164: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  if (!m) return e164;
  return `(${m[1]}) ${m[2]}-${m[3]}`;
}
