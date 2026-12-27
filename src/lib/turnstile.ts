/**
 * The robot check on the sign-up forms (Cloudflare Turnstile). The browser side is
 * src/components/RobotCheck.astro. Needs TURNSTILE_SITE_KEY (var) and TURNSTILE_SECRET_KEY
 * (secret); without the secret the check is off.
 */
const VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export const TOKEN_FIELD = 'cf-turnstile-response';

export async function isHuman(secret: string | undefined, form: FormData, ip: string | null): Promise<boolean> {
  if (!secret) {
    console.warn('robot check is off: TURNSTILE_SECRET_KEY is not set');
    return true;
  }
  const token = String(form.get(TOKEN_FIELD) ?? '');
  if (!token || token.length > 2048) return false;
  try {
    const res = await fetch(VERIFY, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret, response: token, ...(ip ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    const r = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (r.success) return true;
    const codes = r['error-codes'] ?? [];
    console.warn('robot check failed', codes.join(','));
    // Cloudflare's fault or a wrong secret, not the visitor's: let them through, they still have to confirm by email.
    return codes.some((c) => c === 'internal-error' || c.endsWith('-input-secret'));
  } catch (e) {
    console.error('robot check unreachable', e);
    return true;
  }
}
