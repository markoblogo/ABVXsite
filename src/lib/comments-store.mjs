import {get,put,list,BlobPreconditionFailedError} from '@vercel/blob';
import {createHash} from 'node:crypto';

const prefix='comments-v1/';
const pageKey=page=>createHash('sha256').update(page).digest('hex');
const pathname=(page,id)=>prefix+pageKey(page)+'/'+id+'.json';
export function createCommentBlobStore(client={get,put,list}) {
 async function read(path) {
  const value=await client.get(path,{access:'private',useCache:false});
  if (!value || value.statusCode!==200) return null;
  return {item:JSON.parse(await new Response(value.stream).text()),etag:value.blob.etag};
 }
 return {
  async create(item){await client.put(pathname(item.page,item.id),JSON.stringify(item),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'})},
  async get(id){const items=await this.list();return items.find(item=>item.id===id)||null},
  async list(page){
   const result=[];let cursor;const searchPrefix=page?prefix+pageKey(page)+'/':prefix;
   do {
    const found=await client.list({prefix:searchPrefix,limit:1000,...cursor?{cursor}:{}});
    for(const blob of found.blobs){if(!/^comments-v1\/[a-f0-9]{64}\/[a-f0-9]{32}\.json$/.test(blob.pathname))continue;const value=await read(blob.pathname);if(value)result.push(value.item)}
    cursor=found.hasMore?found.cursor:undefined;
   } while(cursor);
   return result;
  },
  async update(item){
   const current=await read(pathname(item.page,item.id));if(!current || current.item.status!=='pending')throw new Error('Comment changed');
   try{await client.put(pathname(item.page,item.id),JSON.stringify(item),{access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:current.etag,contentType:'application/json'})}
   catch(error){if(error instanceof BlobPreconditionFailedError)throw new Error('Comment changed');throw error}
  },
 };
}
