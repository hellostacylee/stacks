import { lookup } from 'node:dns/promises';
import { request as httpRequest, type IncomingMessage } from 'node:http';
import { request as httpsRequest } from 'node:https';
import ipaddr from 'ipaddr.js';

// Resolve once and pin the connection to the checked address, including on redirects.
export async function publicFetch(input:string,kind:'page'|'image', redirects=0):Promise<{data:Buffer;type:string;url:string}>{
 const url=new URL(input);
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||(url.port&&!['80','443'].includes(url.port)))throw new Error('Unsupported address');
 if(redirects>3)throw new Error('Too many redirects');
 const host=url.hostname.replace(/^\[|\]$/g,'');
 const addresses=ipaddr.isValid(host)?[{address:host,family:ipaddr.parse(host).kind()==='ipv6'?6:4}]:await lookup(host,{all:true,verbatim:true});
 if(!addresses.length||addresses.some(a=>{try{const ip=ipaddr.process(a.address);return ip.range()!=='unicast'}catch{return true}}))throw new Error('Address is not public');
 const address=addresses[0];
 return new Promise((resolve,reject)=>{
  const req=(url.protocol==='https:'?httpsRequest:httpRequest)(url,{method:'GET',headers:{'User-Agent':'StacksPreview/1.0','Accept':kind==='page'?'text/html':'image/*'},family:address.family,lookup:((_host:string,_options:unknown,cb:(err:NodeJS.ErrnoException|null,address:string,family:number)=>void)=>cb(null,address.address,address.family)) as never},(res:IncomingMessage)=>{
   if(res.statusCode&&res.statusCode>=300&&res.statusCode<400&&res.headers.location){res.resume();publicFetch(new URL(res.headers.location,url).href,kind,redirects+1).then(resolve,reject);return}
   const type=(res.headers['content-type']||'').split(';')[0].toLowerCase();
   if(res.statusCode!==200||(kind==='page'?!['text/html','application/xhtml+xml'].includes(type):!['image/jpeg','image/png','image/webp','image/gif','image/avif','image/x-icon','image/vnd.microsoft.icon'].includes(type))){res.resume();reject(new Error('Source did not return supported content'));return}
   const chunks:Buffer[]=[];let size=0;const limit=kind==='page'?1024*1024:5*1024*1024;
   res.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>limit){req.destroy(new Error('Response too large'));return}chunks.push(chunk)});
   res.on('end',()=>resolve({data:Buffer.concat(chunks),type,url:url.href}));res.on('error',reject);
  });req.setTimeout(8000,()=>req.destroy(new Error('Request timed out')));req.on('error',reject);req.end();
 });
}
