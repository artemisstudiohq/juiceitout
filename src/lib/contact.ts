export interface ContactInput { name: string; email: string; phone: string; message: string }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseContact(form: FormData): { ok: true; value: ContactInput } | { ok: false; errors: string[] } {
  const s = (k: string, max: number) => String(form.get(k) ?? '').trim().slice(0, max);
  const v = { name: s('name', 200), email: s('email', 200).toLowerCase(), phone: s('phone', 50), message: s('message', 5000) };
  const errors: string[] = [];
  if (!v.name) errors.push('Please enter your name.');
  if (!EMAIL_RE.test(v.email)) errors.push('Please enter a valid email address.');
  if (!v.message) errors.push('Please type a message.');
  return errors.length ? { ok: false, errors } : { ok: true, value: v };
}
