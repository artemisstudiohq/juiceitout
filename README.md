# Juice It Out

Website for the Juice It Out Ideas Journal: product page, Paystack checkout,
on-site blog and announcements. Built with [Astro](https://astro.build) and
runs entirely on Cloudflare (Workers + static assets, D1, R2).

## Architecture

| Piece | Where |
| --- | --- |
| Pages and API routes | Astro, server-rendered on a Cloudflare Worker (`src/pages`) |
| Static files | Workers static assets (`public/`, built `_astro/*`) |
| Database | Cloudflare D1, binding `DB` (`migrations/`) |
| Images / uploads | Cloudflare R2, binding `MEDIA`, served at `/media/<key>` |
| Payments | Paystack: server-side initialize, redirect to Paystack, verify on return + signed webhook |

Prices are always read from the database on the server, never from the form.
An order only moves to `paid` after the transaction is verified with Paystack
and the amount and currency match. The redirect and the webhook can both
arrive; the update is idempotent.

### Data model (D1)

- `products`, `orders`, `order_items`, `payment_events`: journal sales.
- `posts`: blog (Markdown body, draft/published, scheduled `published_at`).
- `announcements`: site-wide banner with optional start/end dates.
- `pending_signups`: sign-ups that haven't confirmed their email yet.
- `subscribers`, `campaigns`, `campaign_sends`: email list, campaigns and the send queue.
- `admin_users`, `admin_sessions`, `login_attempts`: dashboard sign-in.
- `contact_messages`: Contact page inbox.

## Admin dashboard (`/admin`)

Built into the same Worker. Every `/admin` page is guarded by `src/middleware.ts`
(signed-in session required, `no-store`, `noindex`); Astro's origin check blocks
cross-site form posts.

| Path | What it does |
| --- | --- |
| `/admin` | Overview: orders to ship, sales this month and all time, stock, banner |
| `/admin/orders` | Filter by status, search, open an order, mark shipped (with tracking), notes, refunds/cancel, re-check payment with Paystack, CSV export |
| `/admin/posts` | Blog: Markdown editor with toolbar, cover and inline image upload to R2, draft / publish / schedule, admin-only preview |
| `/admin/announcements` | Site banner: add, edit, schedule (start/end), switch on/off |
| `/admin/messages` | Contact form inbox: reply by email, mark read, archive |
| `/admin/campaigns` | Email campaigns: presets from the designs, live preview, test, send or schedule |
| `/admin/subscribers` | Email list, search, CSV export |
| `/admin/account` | Change password; owners add/remove people and issue temporary passwords |

**Sign-in.** Email + password (PBKDF2-SHA256, 100k iterations), 14-day
server-side sessions stored as SHA-256 hashes in `admin_sessions`, and
throttling after repeated failures (`login_attempts`). Roles: `owner` (can add
people) and `editor`.

**First owner.** Set the `ADMIN_SETUP_KEY` secret (`wrangler secret put
ADMIN_SETUP_KEY`, any long random string), open `/admin/setup`, enter the key
and create the owner account. The setup page closes itself once an owner exists.

### Emails

Templates follow the Figma "Mail & Socials" designs (`src/lib/email/template.ts`,
table-based HTML with inline styles; images in `public/email/`, rebuilt with
`node scripts/build-email-assets.mjs`). Sent through [Resend](https://resend.com)
(`src/lib/email/send.ts`).

- **Campaigns** (`/admin/campaigns`): start from a design preset, edit with a live
  preview, send a test, send now or schedule. Audiences: everyone, website
  sign-ups, or buyers. "Leave people out" skips chosen people for that one campaign
  (`campaign_exclusions`); people left out on the Subscribers page
  (`subscribers.left_out_at`) get no campaigns or blog emails until put back. Sending is queued in `campaign_sends` and goes out in
  batches of 100: the Send button sends the first batch, then the every-minute
  cron in `src/worker.ts` carries on (about 500 a minute) and starts scheduled
  campaigns. Each email has a personal unsubscribe link and `List-Unsubscribe`.
- **Automatic emails**: confirm your email (new footer sign-up), welcome (once confirmed), order received (when
  Paystack confirms payment), order delivered (button on a shipped order).

Setup: verify the sending domain in Resend, set `EMAIL_FROM` in
`wrangler.jsonc`, and `npx wrangler secret put RESEND_API_KEY`. Locally,
`RESEND_API_KEY=log` prints emails to the console instead of sending.

### Joining the list

Footer sign-ups wait in `pending_signups` until the person uses the link in the
confirmation email (`/confirm`); Yes Check sign-ups wait until they open the
workbook from their email. Someone who was left out of sends gets them again once
they confirm. Buyers and people added in the dashboard join
straight away. Logic: `src/lib/signup.ts`.

Both forms have a Cloudflare Turnstile robot check (`src/lib/turnstile.ts`,
`src/components/RobotCheck.astro`). Set `TURNSTILE_SITE_KEY` in `wrangler.jsonc`
and `npx wrangler secret put TURNSTILE_SECRET_KEY`; the check is off without them.

## Pages

Styled from the Figma file "JIO-Mails", page "Website" (desktop frames; mobile is
responsive CSS). Images exported from Figma live in `public/images/`.

| Path | Page |
| --- | --- |
| `/` | Landing page |
| `/about`, `/contact` | About, Contact (form saves to `contact_messages`) |
| `/products` | Catalogue |
| `/products/<slug>` | Ideas Journal, Echoes & Light, The Soul Dump, Pocket Buddy |
| `/journal` | Short link to `/products/ideas-journal` |
| `/journal/checkout?product=<slug>` | Paystack checkout for any active product |
| `/blog`, `/blog/<slug>` | Blog |
| `/yes-check` | Yes Check sign-up; emails each person a personal link to the workbook (`public/files/`), counted in `/admin/yes-check` |

Catalogue copy lives in `src/data/products.ts`. Prices for products on sale come
from the `products` table (Ideas Journal ₦30,000, Pocket Buddy ₦3,500); Echoes &
Light and The Soul Dump show "Coming Soon" with the design's prices.

## Local development

```sh
npm install
cp .dev.vars.example .dev.vars      # add your Paystack TEST secret key
npm run db:migrate:local            # creates local D1 with the journal product
npm run dev                         # http://localhost:4321
npm test
```

Paystack test cards: https://paystack.com/docs/payments/test-payments

## Deploying to Cloudflare

```sh
npx wrangler login
npm run deploy                      # first deploy auto-creates the D1 database and R2 bucket
npm run db:migrate:remote
npx wrangler secret put PAYSTACK_SECRET_KEY
npx wrangler secret put ADMIN_SETUP_KEY   # then open /admin/setup once
npx wrangler secret put RESEND_API_KEY    # after verifying the domain in Resend
```

Then:

1. Update `SITE_URL` and `PAYSTACK_PUBLIC_KEY` in `wrangler.jsonc` and redeploy.
2. In the Paystack dashboard, set the webhook URL to `https://<site>/api/paystack/webhook`.
3. When the domain is bought (Cloudflare Registrar), add it as a Custom Domain on the Worker.

Switching to live payments is only a key change: use `sk_live_…` / `pk_live_…`.
