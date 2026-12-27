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

describe('unsubscribe headers', () => {
  it('lets Gmail and Yahoo offer one-tap unsubscribe, only when there is a link', async () => {
    const { buildEmail } = await import('../src/lib/email/mailer');
    const { WELCOME } = await import('../src/lib/email/presets');
    const m = buildEmail('a@example.com', 'Hi', '', WELCOME.content, { token: 't1' });
    expect(m.headers).toEqual({
      'List-Unsubscribe': '<https://jio.example/unsubscribe?token=t1>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });
    expect(m.text).toContain('Unsubscribe: https://jio.example/unsubscribe?token=t1');
    expect(m.html).toContain('/unsubscribe?token=t1');
    expect(buildEmail('a@example.com', 'Hi', '', WELCOME.content, {}).headers).toBeUndefined();
  });
});
