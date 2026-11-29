import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticatedSupabase } from '../../../lib/supabase/server';

// Cookie-authenticated capture for same-origin clients. A browser extension will
// require its own scoped authentication and CORS design before it can use this.
export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== request.nextUrl.origin) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  let auth;
  try { auth = await authenticatedSupabase(); } catch { return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 }); }
  if (!auth) return NextResponse.json({ error: 'Sign in to save links.' }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const input = z.object({ urls: z.array(z.string().url().max(2048)).min(1).max(25), note: z.string().max(5000).default('') }).safeParse(body);
  if (!input.success) return NextResponse.json({ error: 'Provide up to 25 valid links and an optional note.' }, { status: 400 });
  const urls: string[] = [];
  try {
    for (const raw of input.data.urls) {
      const url = new URL(raw);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid URL');
      url.hash = '';
      urls.push(url.toString());
    }
  } catch { return NextResponse.json({ error: 'Only HTTP and HTTPS links are supported.' }, { status: 400 }); }
  if (new Set(urls).size !== urls.length) return NextResponse.json({ error: 'The request contains duplicate links.' }, { status: 409 });
  const created = new Date().toISOString();
  const rows = urls.map(url => {
    const id = randomUUID();
    const title = new URL(url).hostname.replace(/^www\./, '');
    return { user_id: auth.user.id, client_key: id, lifecycle: 'inbox', processing_status: 'saved', url, title, personal_note: input.data.note,
      payload: { id, url, title, description: '', note: input.data.note, created, archived: false, status: 'saved' } };
  });
  const { error } = await auth.client.from('stacks_items').insert(rows);
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'One or more links are already saved.' : 'Could not save links.' }, { status: error.code === '23505' ? 409 : 503 });
  return NextResponse.json({ saved: rows.length }, { status: 201 });
}
