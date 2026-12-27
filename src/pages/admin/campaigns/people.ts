import type { APIRoute } from 'astro';
import { env } from '../../../lib/env';
import { searchPeople } from '../../../lib/email/mailer';

// Search for the "Leave people out" box in the campaign editor (admins only, via middleware).
export const GET: APIRoute = async ({ url }) => {
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
  return Response.json(q ? await searchPeople(env.DB, q) : []);
};
