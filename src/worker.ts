/**
 * Worker entry: Astro handles web requests; the cron trigger (every minute, see
 * wrangler.jsonc) sends queued campaign emails and starts scheduled campaigns.
 */
import { handle } from '@astrojs/cloudflare/handler';
import { processEmailQueue } from './lib/email/mailer';
import type { Env } from './lib/env';

export default {
  fetch: handle,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(processEmailQueue(env.DB).catch((e) => console.error('email queue failed', e)));
  },
} satisfies ExportedHandler<Env>;
