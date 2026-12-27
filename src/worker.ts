/**
 * Worker entry: Astro handles web requests; the cron trigger (every minute, see
 * wrangler.jsonc) sends queued campaign emails and starts scheduled campaigns;
 * incoming email (Cloudflare Email Routing → this Worker) records Selar sales.
 */
import { handle } from '@astrojs/cloudflare/handler';
import { processEmailQueue } from './lib/email/mailer';
import { retryWorkbookEmails } from './lib/yes-check';
import { processPendingSignups } from './lib/signup';
import { handleSaleEmail } from './lib/selar-email';
import type { Env } from './lib/env';

export default {
  fetch: handle,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(processEmailQueue(env.DB).catch((e) => console.error('email queue failed', e)));
    ctx.waitUntil(retryWorkbookEmails(env.DB).catch((e) => console.error('workbook emails failed', e)));
    ctx.waitUntil(processPendingSignups(env.DB).catch((e) => console.error('pending sign-ups failed', e)));
  },
  async email(message: ForwardableEmailMessage, env: Env) {
    const result = await handleSaleEmail(await new Response(message.raw).arrayBuffer(), env.DB, env.SELAR_WEBHOOK_KEY);
    console.log('sale email from', message.from, '->', result);
  },
} satisfies ExportedHandler<Env>;
