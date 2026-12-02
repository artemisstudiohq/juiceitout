import { env } from './env';
import { randomToken } from './auth';

const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_ACCEPT = Object.keys(TYPES).join(',');

/** Store an uploaded image in R2 under `<folder>/` and return its key, or null if it isn't an allowed image. */
export async function saveImage(file: FormDataEntryValue | null, folder: string): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  const ext = TYPES[file.type];
  if (!ext || file.size > MAX_IMAGE_BYTES) return null;
  const key = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomToken(9)}.${ext}`;
  await env.MEDIA.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  return key;
}

export const isUpload = (v: FormDataEntryValue | null) => v instanceof File && v.size > 0;
