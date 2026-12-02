import { env as cfEnv } from 'cloudflare:workers';

export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  SITE_URL: string;
  PAYSTACK_PUBLIC_KEY: string;
  PAYSTACK_SECRET_KEY: string;
  CURRENCY: string;
}

export const env = cfEnv as unknown as Env;
