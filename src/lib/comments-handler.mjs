import {createCommentService,validModeratorToken} from './comments-core.mjs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
export function createCommentsHandler({store,token,enabled,allow}) {
 return async request=>{
  if(!enabled||typeof token!=='string'||token.length<32)return reply({error:'Comments are temporarily unavailable.'},503);
  let sameOrigin=false;
  try {
   const origin=new URL(request.headers.get('origin')||'');
   const host=request.headers.get('host')||new URL(request.url).host;
   const protocol=request.headers.get('x-forwarded-proto')||new URL(request.url).protocol.replace(':','');
   sameOrigin=origin.host===host && origin.protocol===protocol+':';
  } catch {}
  if(!sameOrigin)return reply({error:'Invalid request.'},403);
  if(Number(request.headers.get('content-length')||0)>16000)return reply({error:'Request too large.'},413);
  try{
   const reader=request.body?.getReader();if(!reader)return reply({error:'Invalid request.'},400);
   const chunks=[];let size=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16000){await reader.cancel();return reply({error:'Request too large.'},413)}chunks.push(value)}}finally{reader.releaseLock()}
   const data=JSON.parse(Buffer.concat(chunks).toString('utf8')),service=createCommentService(store);
   const ip=(request.headers.get('x-vercel-forwarded-for')||'').split(',')[0].trim();
   if(data.action==='list'){
    if(!await allow(ip,token,undefined,undefined,'list'))return reply({error:'Please try again later.'},429);
    return reply({comments:await service.list(data)});
   }
   if(data.action==='submit'){
    if(!await allow(ip,token))return reply({error:'Please try again later.'},429);
    if(data.website)return reply({error:'Invalid request.'},400);
    return reply({comment:await service.submit(data)},201);
   }
   if(!await allow(ip,token,undefined,undefined,'moderator'))return reply({error:'Please try again later.'},429);
   const auth=request.headers.get('authorization')||'';
   if(!validModeratorToken(auth.startsWith('Bearer ')?auth.slice(7):'',token))return reply({error:'Unauthorized'},401);
   if(data.action==='pending')return reply({comments:await service.pending()});
   if(data.action==='moderate')return reply({comment:await service.moderate(data)});
   return reply({error:'Unknown action.'},400);
  }catch(error){console.error('Comment operation failed',error instanceof Error?error.message:'unknown');return reply({error:'Unable to process comment.'},400)}
 };
}
