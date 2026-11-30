import { NextResponse } from 'next/server';
import { load } from 'cheerio';
import { authenticatedSupabase } from '../../../lib/supabase/server';

export const runtime = 'nodejs';
const sources = [
  { name: 'OpenAI', url: 'https://openai.com/news/rss.xml', format: 'rss' },
  { name: 'Anthropic', url: 'https://www.anthropic.com/news', format: 'html' },
  { name: 'Google AI', url: 'https://blog.google/technology/ai/rss/', format: 'rss' },
  { name: 'Meta AI', url: 'https://about.fb.com/news/feed/', format: 'rss' },
  { name: 'Hugging Face', url: 'https://huggingface.co/blog/feed.xml', format: 'rss' },
] as const;
export type Launch = { title: string; url: string; company: string; date: string; description: string };
function clean(text: string) { return text.replace(/\s+/g, ' ').trim(); }
function validUrl(value: string, base: string) { try { const url = new URL(value, base); return url.protocol === 'https:' && url.hostname === new URL(base).hostname ? url.href : ''; } catch { return ''; } }
function dateValue(value: string) { const n = Date.parse(value); return Number.isFinite(n) ? new Date(n).toISOString() : ''; }
async function readSource(source: typeof sources[number]): Promise<Launch[]> {
  const response = await fetch(source.url, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(9000), headers: { 'User-Agent': 'StacksLaunches/1.0' } });
  if (!response.ok) throw new Error('Source unavailable');
  const text = await response.text();
  if (text.length > 3000000) throw new Error('Source too large');
  if (source.format === 'html') {
    const $ = load(text); const items: Launch[] = [];
    $('article, li[data-listing-row]').each((_, article) => {
      const node = $(article); const link = node.find('a').filter((_, a) => $(a).find('h2,h3,h4').length > 0).first();
      const title = clean(link.find('h2,h3,h4').first().text()); const url = validUrl(link.attr('href') || '', source.url);
      const date = dateValue(node.find('time').first().attr('datetime') || node.find('time').first().text());
      const description = clean(link.find('p').first().text() || node.find('p').last().text()).slice(0, 280);
      if (title && url && date) items.push({ title, url, date, description, company: source.name });
    });
    if (!items.length) throw new Error('No readable announcements');
    const unique = new Set<string>();
    return items.sort((a, b) => b.date.localeCompare(a.date)).filter(item => { if (unique.has(item.url)) return false; unique.add(item.url); return true; }).slice(0, 30);
  }
  const $ = load(text, { xmlMode: true }); const items: Launch[] = [];
  $('item, entry').each((_, item) => {
    const node = $(item); const title = clean(node.children('title').first().text());
    const rawLink = node.children('link').first().attr('href') || node.children('link').first().text();
    const url = validUrl(rawLink, source.url); const date = dateValue(node.children('pubDate, published, updated').first().text());
    const description = clean(load(node.children('description, summary').first().text()).text()).slice(0, 280);
    if (title && url && date) items.push({ title, url, date, description, company: source.name });
  });
  if (!items.length) throw new Error('No readable announcements');
  const relevant = source.name === 'Meta AI' ? items.filter(item => /\b(ai|artificial intelligence|llama|muse|model)\b/i.test(`${item.title} ${item.description}`)) : items;
  return relevant.slice(0, 30);
}
export async function GET() {
  try { if (!await authenticatedSupabase()) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 }); }
  catch { return NextResponse.json({ error: 'Authentication is unavailable.' }, { status: 503 }); }
  const results = await Promise.allSettled(sources.map(readSource));
  const unavailable = sources.filter((_, i) => results[i].status === 'rejected').map(s => s.name);
  const seen = new Set<string>();
  const entries = results.flatMap(r => r.status === 'fulfilled' ? r.value : []).sort((a, b) => b.date.localeCompare(a.date)).filter(item => { if (seen.has(item.url)) return false; seen.add(item.url); return true; });
  return NextResponse.json({ entries, unavailable, checkedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'private, no-store' } });
}
