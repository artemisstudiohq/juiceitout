const API = 'https://api.paystack.co';

export interface InitializeArgs {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  currency?: string;
  metadata?: Record<string, unknown>;
}

export interface PaystackTransaction {
  id: number;
  status: string; // success | failed | abandoned | ...
  reference: string;
  amount: number; // kobo
  currency: string;
  paid_at: string | null;
}

async function call<T>(secretKey: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => null)) as { status: boolean; message: string; data: T } | null;
  if (!res.ok || !body?.status) {
    throw new Error(`Paystack ${path} failed: ${res.status} ${body?.message ?? ''}`.trim());
  }
  return body.data;
}

export function initializeTransaction(secretKey: string, a: InitializeArgs) {
  return call<{ authorization_url: string; access_code: string; reference: string }>(
    secretKey,
    '/transaction/initialize',
    {
      method: 'POST',
      body: JSON.stringify({
        email: a.email,
        amount: a.amountKobo,
        reference: a.reference,
        callback_url: a.callbackUrl,
        currency: a.currency ?? 'NGN',
        metadata: a.metadata,
      }),
    },
  );
}

export function verifyTransaction(secretKey: string, reference: string) {
  return call<PaystackTransaction>(secretKey, `/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Paystack signs webhooks with HMAC-SHA512 of the raw body using the secret key. */
export async function verifyWebhookSignature(secretKey: string, rawBody: string, signature: string | null) {
  if (!signature) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secretKey),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody)));
  const expected = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  return timingSafeEqual(expected, signature.toLowerCase());
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function newReference() {
  const rand = crypto.getRandomValues(new Uint8Array(6));
  return 'JIO-' + Date.now().toString(36).toUpperCase() + '-' + [...rand].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}
