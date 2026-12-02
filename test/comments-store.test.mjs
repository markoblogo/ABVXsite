import test from 'node:test';import assert from 'node:assert/strict';
import {createCommentBlobStore} from '../src/lib/comments-store.mjs';
import {createCommentService} from '../src/lib/comments-core.mjs';
function fake(){const objects=new Map();return {
 async get(path,options){assert.equal(options.access,'private');const v=objects.get(path);return v?{statusCode:200,stream:new Response(v.body).body,blob:{etag:v.etag}}:null},
 async put(path,body,options){assert.equal(options.access,'private');const old=objects.get(path);if(old&&!options.ifMatch&&!options.allowOverwrite)throw Error('already exists');if(options.ifMatch&&old?.etag!==options.ifMatch)throw Error('conflict');objects.set(path,{body,etag:String(Math.random())})},
 async list({prefix}){return {blobs:[...objects.keys()].filter(x=>x.startsWith(prefix)).map(pathname=>({pathname})),hasMore:false}}
}}
test('private storage filters by page and retains pending secrecy after reload',async()=>{
 const client=fake(),store=createCommentBlobStore(client),service=createCommentService(store),a='a'.repeat(64),b='b'.repeat(64);
 const item=await service.submit({page:'/writing/one',name:'One',body:'hidden',session:a});await service.submit({page:'/books/two',name:'Two',body:'other',session:b});
 assert.equal((await store.list('/writing/one')).length,1);assert.deepEqual(await service.list({page:'/writing/one',session:b}),[]);
 assert.equal((await service.list({page:'/writing/one',session:a}))[0].body,'hidden');
 await service.moderate({id:item.id,page:'/writing/one',status:'approved'});assert.equal((await service.list({page:'/writing/one'}))[0].body,'hidden');
});
test('a moderation lookup reads only its page/id record, regardless of history',async()=>{
 const base=fake();const seen=[];
 const client={...base,async get(path,opts){seen.push(path);return base.get(path,opts)},async list(){throw Error('History scan forbidden during a decision')}};
 const store=createCommentBlobStore(client),service=createCommentService(store);
 const item=await service.submit({page:'/writing/one',name:'Reader',body:'Pending',session:'a'.repeat(64)});
 await service.moderate({page:item.page,id:item.id,status:'rejected'});
 assert.equal(seen.length,2);assert.equal(seen[0],seen[1]);
 await assert.rejects(()=>service.moderate({id:item.id,status:'approved'}));
});
