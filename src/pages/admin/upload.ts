import type { APIRoute } from 'astro';
import { saveImage } from '../../lib/media';

// Image upload used by the blog editor's "Add image" button. Returns the public URL.
export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData().catch(() => null);
  const key = form ? await saveImage(form.get('file'), 'blog') : null;
  if (!key) return Response.json({ error: 'Images must be JPG, PNG, WebP or GIF and under 5 MB.' }, { status: 400 });
  return Response.json({ url: `/media/${key}` });
};
