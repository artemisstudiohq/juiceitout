import { describe, expect, it, vi } from 'vitest';
vi.mock('cloudflare:workers', () => ({ env: { SITE_URL: 'https://jio.example' } }));
import { YES_CHECK_EMAIL } from '../src/lib/email/presets';
import { renderEmail, renderText } from '../src/lib/email/template';
import { looksLikeBot, withWorkbookLink, workbookPath } from '../src/lib/yes-check';

describe('yes check', () => {
  it('puts the personal link in the email, even if the button text was emptied', () => {
    const url = 'https://jio.example' + workbookPath('abc123');
    const c = withWorkbookLink({ ...YES_CHECK_EMAIL.content, button: null }, url);
    expect(renderEmail(c, { siteUrl: 'https://jio.example', name: 'Ada' })).toContain(`href="${url}"`);
    expect(renderText(c, { siteUrl: 'https://jio.example' })).toContain(`Open the workbook: ${url}`);
  });
  it('does not count link previews as people', () => {
    expect(looksLikeBot('facebookexternalhit/1.1')).toBe(true);
    expect(looksLikeBot(null)).toBe(true);
    expect(looksLikeBot('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1')).toBe(false);
  });
});
