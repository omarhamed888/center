/**
 * Accept the common ways users type an Egyptian mobile number and store it in
 * the local 01XXXXXXXXX format expected by the database.
 */
export function normalizeEgyptianMobile(value: unknown): unknown {
  if (typeof value !== 'string') return value;

  let digits = value.trim().replace(/[^0-9+]/g, '');
  if (digits.startsWith('+20')) digits = `0${digits.slice(3)}`;
  else if (digits.startsWith('0020')) digits = `0${digits.slice(4)}`;
  else if (/^1[0125]\d{8}$/.test(digits)) digits = `0${digits}`;

  return digits;
}
