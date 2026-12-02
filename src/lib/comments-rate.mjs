import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {createHmac} from 'node:crypto';

// Use private storage and optimistic concurrency so limits span serverless instances.
export async function allowCommentRequest(ip,secret,client={get,put},now=Date.now(),kind='submit') {
 if(typeof ip!=='string'||!ip||typeof secret!=='string'||secret.length<32)return false;
 const window=Math.floor(now/600000),key=createHmac('sha256',secret).update(ip+'|'+window+'|'+kind).digest('hex');
 const path='comments-rate-v1/'+key+'.json';
 for(let attempt=0;attempt<3;attempt++){
  const prior=await client.get(path,{access:'private',useCache:false});
  let count=0,etag;
  if(prior?.statusCode===200){const data=JSON.parse(await new Response(prior.stream).text());count=data.count;etag=prior.blob.etag;if(!Number.isSafeInteger(count))return false}
  if(count>=(kind==='list'?120:kind==='moderator'?30:12))return false;
  try{
   await client.put(path,JSON.stringify({count:count+1}),{access:'private',addRandomSuffix:false,contentType:'application/json',...(etag?{allowOverwrite:true,ifMatch:etag}:{allowOverwrite:false})});
   return true;
  }catch(error){if(!(error instanceof BlobPreconditionFailedError)&&!error.message?.includes('already exists'))throw error}
 }
 return false;
}
