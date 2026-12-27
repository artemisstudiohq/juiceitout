/** Reads the campaign editor form into campaign fields. Pure, so it can be tested. */
import { BANDS, IMAGES, THEMES, type BandKey, type EmailContent, type ImageKey, type ThemeKey } from './template';

export interface CampaignFields {
  subject: string;
  preheader: string;
  audience: string;
  /** Subscriber ids to leave out of this campaign. */
  exclude: number[];
  content: EmailContent;
}

const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? '').trim().slice(0, max);
const imageKey = (v: string): ImageKey => (v === 'none' || v === 'upload' || v in IMAGES ? (v as ImageKey) : 'none');
const SAFE_URL = /^(https?:\/\/|\/|mailto:)/i;

export function parseCampaignForm(f: FormData): CampaignFields {
  const theme = s(f, 'theme', 20);
  const bandColor = s(f, 'band_color', 20);
  const image = imageKey(s(f, 'image', 20));
  const bandImage = imageKey(s(f, 'band_image', 20));
  const buttonUrl = s(f, 'button_url', 500);
  const imageUrl = s(f, 'image_url', 500);
  const bandImageUrl = s(f, 'band_image_url', 500);
  const okUrl = (u: string) => (u && SAFE_URL.test(u) ? u : undefined);
  return {
    subject: s(f, 'subject', 150),
    preheader: s(f, 'preheader', 200),
    audience: ['all', 'newsletter', 'buyers'].includes(s(f, 'audience', 20)) ? s(f, 'audience', 20) : 'all',
    exclude: [...new Set(f.getAll('exclude').map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))],
    content: {
      theme: (theme in THEMES ? theme : 'orange') as ThemeKey,
      headline: s(f, 'headline', 120),
      subheadline: s(f, 'subheadline', 200),
      image,
      imageUrl: image === 'upload' ? okUrl(imageUrl) : undefined,
      greeting: s(f, 'greeting', 120),
      body: String(f.get('body') ?? '').slice(0, 20_000),
      band: f.get('band_on') === 'on'
        ? {
            color: (bandColor in BANDS ? bandColor : 'tomato') as BandKey,
            heading: s(f, 'band_heading', 200),
            points: String(f.get('band_points') ?? '').split('\n').map((p) => p.trim()).filter(Boolean).slice(0, 6).map((p) => p.slice(0, 400)),
            image: bandImage,
            imageUrl: bandImage === 'upload' ? okUrl(bandImageUrl) : undefined,
          }
        : null,
      closing: s(f, 'closing', 400),
      button: s(f, 'button_text', 40) ? { text: s(f, 'button_text', 40), url: okUrl(buttonUrl) ?? '/' } : null,
      signoff: s(f, 'signoff', 300),
    },
  };
}
