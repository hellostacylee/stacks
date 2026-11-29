import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createServerSupabase(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)throw new Error('Supabase is not configured');
 const store=await cookies();
 return createServerClient(url,key,{cookies:{getAll(){return store.getAll()},setAll(values){try{values.forEach(({name,value,options})=>store.set(name,value,options))}catch{}}}});
}
export async function authenticatedSupabase(){
 const client=await createServerSupabase();
 const {data,error}=await client.auth.getUser();
 if(error||!data.user)return null;
 return {client,user:data.user};
}
