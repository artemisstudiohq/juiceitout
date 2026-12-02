import { Marked } from 'marked';

// Blog posts are written by trusted admins in the dashboard, but we still strip
// raw HTML and unsafe URLs so a pasted snippet can't inject scripts.
const SAFE_URL = /^(https?:|mailto:|\/|#)/i;

const md = new Marked({
  gfm: true,
  async: false,
  walkTokens(token) {
    if ((token.type === 'link' || token.type === 'image') && !SAFE_URL.test(token.href.trim())) {
      token.href = '#';
    }
  },
  renderer: {
    html: () => '',
  },
});

export function renderMarkdown(src: string): string {
  return md.parse(src) as string;
}
