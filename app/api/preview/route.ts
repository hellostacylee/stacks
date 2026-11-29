import { authenticatedSupabase } from '../../../lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { load } from 'cheerio';
import { publicFetch } from '../../../lib/public-fetch';
export const runtime='nodejs';
export async function POST(request:NextRequest){
 try{if(!await authenticatedSupabase())return NextResponse.json({error:'Sign in required.'},{status:401})}catch{return NextResponse.json({error:'Authentication is not configured.'},{status:503})}
 try{
  const {url}=await request.json();if(typeof url!=='string'||url.length>2048)return NextResponse.json({error:'Invalid URL'},{status:400});
  const page=await publicFetch(url,'page');const $=load(page.data.toString('utf8'));
  const title=($('meta[property="og:title"]').attr('content')||$('title').first().text()||'').trim().slice(0,200);
  const raw=$('meta[property="og:image"]').attr('content')||$('meta[name="twitter:image"]').attr('content');
  let image:string|undefined;
  if(raw){try{const candidate=new URL(raw,page.url);if(['http:','https:'].includes(candidate.protocol))image=candidate.href}catch{}}
  const description=($('meta[property="og:description"]').attr('content')||$('meta[name="description"]').attr('content')||'').trim().slice(0,400);
  let favicon:string|undefined;const icon=$('link[rel~="icon"]').first().attr('href');try{if(icon){const u=new URL(icon,page.url);if(['http:','https:'].includes(u.protocol))favicon=u.href}}catch{}
  return NextResponse.json({title,image,description,favicon});
 }catch{return NextResponse.json({error:'Preview unavailable. You can still add the details manually.'},{status:422})}
}
