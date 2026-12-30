/**
 * Starting points for campaigns, taken from the Figma "Mail & Socials" designs
 * (copy lightly tidied), plus the automatic emails: welcome, order received and
 * order delivered.
 */
import { esc, type EmailContent } from './template';
import { formatNaira } from '../money';

const SIGNOFF = 'We really can’t wait to see your ideas come to life already 🥳\nThe JIO Team';
const JOURNAL = '/products/ideas-journal';

export const PRESETS: Record<string, { label: string; description: string; subject: string; preheader: string; content: EmailContent }> = {
  preorder: {
    label: 'Pre-order is live',
    description: 'Orange header, “Here’s what’s up” list, Pre-order button.',
    subject: 'Pre-order is now live 🥳',
    preheader: 'Save your copy of the Juice It Out Ideas Journal today.',
    content: {
      theme: 'orange', headline: 'Pre-order is now live 🥳', subheadline: '', image: 'journals',
      greeting: 'Hey {name},',
      body: 'It’s been a while waiting to finally have your own copy of the Juice It Out Journal. Well, the good news is that you can now pre-order your journal.',
      band: {
        color: 'tomato', heading: 'Here’s what’s up', image: 'box',
        points: [
          '📦 When you pre-order now, you’ve automatically saved a copy for yourself.',
          '🛵 You get the launch order discount 💯 and free delivery (for Juicers in Lagos, Nigeria).',
          '💡 You’ll start receiving insightful mail about the journal and how to make the most of it.',
        ],
      },
      closing: 'It’s time to take action now, so you don’t miss out on these benefits. 🥳',
      button: { text: 'Pre-order now', url: JOURNAL }, signoff: SIGNOFF,
    },
  },
  awareness: {
    label: 'Your ideas deserve more',
    description: 'Orange header, three reasons, Explore button.',
    subject: 'Your ideas deserve more than a notebook 📚',
    preheader: 'Give them a home. Give them structure.',
    content: {
      theme: 'orange', headline: 'Your ideas deserve more than a notebook 📚', subheadline: 'Give them a home.\nGive them structure.', image: 'journals',
      greeting: 'Hey {name},',
      body: 'You’re not short on ideas. You’re short on a system that holds them, sharpens them, and shows you what to do next. That’s where we come in.',
      band: {
        color: 'tomato', heading: 'The JIO Ideas Journal is a thinking tool that helps you own your ideas through', image: 'box',
        points: ['💭 Reflection', '💯 Building conviction', '🧠 Connecting with your thinking'],
      },
      closing: 'The first step always begins with taking action.',
      button: { text: 'Explore the journal', url: JOURNAL }, signoff: SIGNOFF,
    },
  },
  listens: {
    label: 'A tool that listens back',
    description: 'Green header, pink band, Own the journal button.',
    subject: 'You need a tool that listens back',
    preheader: 'Not just paper. Presence.',
    content: {
      theme: 'green', headline: 'You need a tool that listens back. 👂🏾', subheadline: 'Not just paper. Presence.', image: 'journals',
      greeting: 'Hey {name},',
      body: 'Not another planner. Not another blank page. But a journal that meets you where you are, and guides you where you’re going.',
      band: {
        color: 'pink', heading: '', image: 'cover',
        points: ['Productivity is not your problem. Disconnection is. This is not a journal that tells you what to do. It reconnects you to why you’re doing it.'],
      },
      closing: 'The first step always begins with taking action.',
      button: { text: 'Own the journal', url: JOURNAL }, signoff: SIGNOFF,
    },
  },
  meet: {
    label: 'Meet the Idea Journal',
    description: 'Lime header, purple “what you should know” band.',
    subject: 'Have you met the JIO Ideas Journal yet?',
    preheader: 'Call this a re-introduction.',
    content: {
      theme: 'lime', headline: 'Meet the Idea Journal', subheadline: '', image: 'cover',
      greeting: 'Hey {name},',
      body: 'I know you’re probably wondering, “Haven’t I met the JIO Ideas Journal yet?” 🤔\n\nWell, feel free to call this a re-introduction, as you might have forgotten about this new system coming your way soon. 😄',
      band: {
        color: 'purple', heading: 'Here’s what you should know', image: 'box',
        points: [
          '🧠 No matter how advanced you get, you still need a tool like the JIO, because the most innovative ideas still begin as scribbles and raw thoughts.',
          '🧠 The JIO Ideas Journal offers an intentional space to build ideas without being bombarded by content, notifications or even over-helpful AI. It restores deep thinking, the superpower a lot of people are missing.',
        ],
      },
      closing: 'Ideas shouldn’t just be written down, they should be designed.',
      button: { text: 'Explore the journal', url: JOURNAL }, signoff: SIGNOFF,
    },
  },
  blank: {
    label: 'Start from scratch',
    description: 'Just the header, your words and a button.',
    subject: '',
    preheader: '',
    content: {
      theme: 'purple', headline: '', subheadline: '', image: 'none', greeting: 'Hey {name},', body: '',
      band: null, closing: '', button: { text: 'Visit the website', url: '/' }, signoff: SIGNOFF,
    },
  },
};

/** Sent automatically to new newsletter subscribers. */
export const WELCOME = {
  subject: 'Welcome aboard, friend 🍊',
  preheader: 'Welcome to clarity.',
  content: {
    theme: 'lime', headline: 'Welcome aboard', subheadline: '', image: 'cover',
    greeting: 'Hey {name},',
    body: 'Welcome to clarity. We understand the chaos of scattered thinking and the paralysis that comes from too many possibilities.\n\nLet’s not even talk about the habit of starting ideas and not executing, or the fear of failure disguised as overplanning.',
    band: {
      color: 'purple', heading: 'The JIO Ideas Journal is power for:', image: 'box',
      points: [
        'The overwhelmed creative who is tired of starting and stopping.',
        'The thoughtful builder who wants to work with more intentionality and less anxiety.',
        'The person who knows they are sitting on something brilliant, but just needs a system to bring it to life.',
      ],
    },
    closing: 'You need a safe space away from distraction.',
    button: { text: 'Meet the journal', url: JOURNAL }, signoff: SIGNOFF,
  } satisfies EmailContent,
};

/** Sent when someone signs up on /yes-check. Starting text: it can be edited at /admin/yes-check/email. */
export const YES_CHECK_EMAIL = {
  subject: 'Your Yes Check workbook is here',
  preheader: 'Pick one idea and take it through five honest questions.',
  content: {
    theme: 'lime', headline: 'The Yes Check is yours', subheadline: 'Not every idea deserves your yes.', image: 'workbook',
    greeting: 'Hey {name},',
    body: 'Thank you for asking for The Yes Check. Your workbook is ready, and the button below opens it. You can type your answers in or print it and write by hand.\n\nStart by putting down every idea that’s asking for your attention. Then pick the one you’d be sorry never to have explored, and take only that one through the five questions. Your answers can be unfinished.\n\nWhen you reach the last page, reply to this email and tell us what you decided. We’d love to know.',
    band: null,
    closing: 'You’ll also hear from us once a week in the Juice It Out newsletter.',
    button: { text: 'Open the workbook', url: '/yes-check' }, signoff: 'Take your time with it.\nThe JIO Team',
  } as EmailContent,
};

export interface OrderForEmail {
  reference: string;
  customer_name: string;
  shipping_address: string;
  shipping_city: string;
  shipping_state: string;
  total_kobo: number;
  tracking_info?: string;
  items: { product_name: string; quantity: number; unit_price_kobo: number }[];
}

const FONT = "'DM Sans', Helvetica, Arial, sans-serif";
function orderSummary(o: OrderForEmail, showTracking = false): string {
  const rows = o.items.map((i) => `<tr>
      <td style="padding:8px 0;border-bottom:1px solid #EEE;font-family:${FONT};font-size:15px;color:#111;">${i.quantity} × ${esc(i.product_name)}</td>
      <td align="right" style="padding:8px 0;border-bottom:1px solid #EEE;font-family:${FONT};font-size:15px;color:#111;white-space:nowrap;">${formatNaira(i.unit_price_kobo * i.quantity)}</td></tr>`).join('');
  const address = [o.shipping_address, o.shipping_city, o.shipping_state].filter(Boolean).map(esc).join(', ');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 18px;border-collapse:separate;"><tr><td style="border:2px solid #000;border-radius:12px;padding:14px 18px;background:#FFF9F0;">
    <p style="margin:0 0 6px;font-family:${FONT};font-size:13px;color:#555;">Order ${esc(o.reference)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}
      <tr><td style="padding:10px 0 0;font-family:${FONT};font-size:16px;font-weight:700;color:#000;">Total paid</td>
      <td align="right" style="padding:10px 0 0;font-family:${FONT};font-size:16px;font-weight:700;color:#000;">${formatNaira(o.total_kobo)}</td></tr>
    </table>
    ${address ? `<p style="margin:12px 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:#333;"><strong>Delivering to:</strong> ${address}</p>` : ''}
    ${showTracking && o.tracking_info ? `<p style="margin:6px 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:#333;"><strong>Courier:</strong> ${esc(o.tracking_info)}</p>` : ''}
  </td></tr></table>`;
}

export function orderReceivedEmail(o: OrderForEmail) {
  return {
    subject: `We’ve received your order (${o.reference})`,
    preheader: 'Thank you! Your Juice It Out order is confirmed.',
    content: {
      theme: 'tomato', headline: 'We’ve received your order', subheadline: '', image: 'collection',
      greeting: 'Hey {name},',
      body: 'Thank you for your order! Your payment went through and we’re getting your package ready. Here’s what you bought:',
      extraHtml: orderSummary(o),
      band: null,
      closing: 'We’ll email you again when it’s been delivered. Questions? Just reply to this email.',
      button: { text: 'Read the blog', url: '/blog' }, signoff: SIGNOFF,
    } satisfies EmailContent,
  };
}

export function orderDeliveredEmail(o: OrderForEmail) {
  return {
    subject: 'Your order has been delivered 🎉',
    preheader: 'Your Juice It Out journal has arrived. Time to put your ideas to work.',
    content: {
      theme: 'lime', headline: 'Your order has been delivered', subheadline: '', image: 'cover',
      greeting: 'Hey {name},',
      body: 'Your Juice It Out order has been delivered. We hope you love it!\n\nStart with one idea, however small, and give it a home on the first page. Share your unboxing with us on Instagram: we’d love to see it.',
      extraHtml: orderSummary(o, true),
      band: null,
      closing: 'Something not right with your order? Just reply to this email and we’ll sort it out.',
      button: { text: 'Say hi on Instagram', url: 'https://instagram.com/juiceitout1' }, signoff: SIGNOFF,
    } satisfies EmailContent,
  };
}

/** Sent to everyone when a blog post goes live (see announceNewPosts). */
export function newPostEmail(p: { slug: string; title: string; excerpt: string; cover_key: string | null; banner_key: string | null }) {
  const img = p.cover_key || p.banner_key;
  return {
    subject: `New on the blog: ${p.title}`,
    preheader: p.excerpt || 'A new post is up on the Juice It Out blog.',
    content: {
      theme: 'lime', headline: p.title, subheadline: 'New on the blog',
      image: img ? 'upload' : 'collection', ...(img ? { imageUrl: `/media/${img}` } : {}),
      greeting: 'Hey {name},',
      body: `We just published a new post on the blog.${p.excerpt ? `\n\n${p.excerpt}` : ''}`,
      band: null,
      closing: 'Grab a cup of something nice and give it a read.',
      button: { text: 'Read the post', url: `/blog/${p.slug}?from=email` }, signoff: SIGNOFF,
    } satisfies EmailContent,
  };
}
