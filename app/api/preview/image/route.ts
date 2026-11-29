import { authenticatedSupabase } from '../../../../lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { publicFetch } from '../../../../lib/public-fetch';
export const runtime='nodejs';
export async function GET(request:NextRequest){try{if(!await authenticatedSupabase())return new NextResponse(null,{status:401})}catch{return new NextResponse(null,{status:503})}try{const url=request.nextUrl.searchParams.get('url');if(!url||url.length>2048)throw new Error();const image=await publicFetch(url,'image');return new NextResponse(new Uint8Array(image.data),{headers:{'Content-Type':image.type,'Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'}})}catch{return new NextResponse(null,{status:404})}}
