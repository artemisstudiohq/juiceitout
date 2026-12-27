import { env as cfEnv } from 'cloudflare:workers';

export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  /** Static files from public/ (added by the Astro Cloudflare adapter). */
  ASSETS: Fetcher;
  SITE_URL: string;
  PAYSTACK_PUBLIC_KEY: string;
  PAYSTACK_SECRET_KEY: string;
  /** Shared key that Zapier sends with each Selar sale. */
  SELAR_WEBHOOK_KEY?: string;
  CURRENCY: string;
  /** Secret needed once, on /admin/setup, to create the first owner account. */
  ADMIN_SETUP_KEY?: string;
  /** Resend API key (secret). `log` prints emails instead of sending (local dev). */
  RESEND_API_KEY?: string;
  /** e.g. "Juice It Out <hello@juiceitouthub.com>" — the domain must be verified in Resend. */
  EMAIL_FROM?: string;
  EMAIL_REPLY_TO?: string;
  /** Cloudflare Turnstile robot check on the sign-up forms. The check is off until both are set. */
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
}

export const env = cfEnv as unknown as Env;
