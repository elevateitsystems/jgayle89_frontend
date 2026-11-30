/** Date-of-birth rules. Pure; all dates are "YYYY-MM-DD" and `today` is passed in so tests are deterministic. */

const DAY = 86_400_000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function parts(iso: string): [number, number, number] | null {
  const m = ISO.exec(iso);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === mo - 1 && check.getUTCDate() === d ? [y, mo, d] : null;
}

/** A message when the value can't be a member's date of birth, otherwise null. Empty is allowed (the field is optional). */
export function dobIssue(dob: string, today: string): string | null {
  if (!dob) return null;
  const p = parts(dob);
  if (!p) return "Enter a valid date";
  if (dob > today) return "Date of birth can't be in the future";
  if (p[0] < 1900) return "Enter a year from 1900 onwards";
  return null;
}

export function birthMonth(dob: string): number | null {
  return parts(dob)?.[1] ?? null;
}

/** Days from `today` to the next birthday (0 = today). 29 February is marked on the 28th in non-leap years. */
export function daysUntilBirthday(dob: string, today: string): number | null {
  const b = parts(dob);
  const t = parts(today);
  if (!b || !t) return null;
  const now = Date.UTC(t[0], t[1] - 1, t[2]);
  const inYear = (year: number) => {
    const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
    return Date.UTC(year, b[1] - 1, b[1] === 2 && b[2] === 29 && !leap ? 28 : b[2]);
  };
  const next = inYear(t[0]) >= now ? inYear(t[0]) : inYear(t[0] + 1);
  return Math.round((next - now) / DAY);
}
