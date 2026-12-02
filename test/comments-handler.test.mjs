import test from 'node:test';import assert from 'node:assert/strict';import {createCommentsHandler} from '../src/lib/comments-handler.mjs';
function memory(){let r=new Map();return{async create(x){r.set(x.id,x)},async list(){return [...r.values()]},async get(id){return r.get(id)},async update(x){r.set(x.id,x)}}}
const token='m'.repeat(40),alice='a'.repeat(64),bob='b'.repeat(64),page='/writing/one';
function req(body,auth,origin='https://example.com'){return new Request('https://example.com/api/comments',{method:'POST',headers:{origin,'content-type':'application/json','x-vercel-forwarded-for':'127.0.0.1',...auth?{authorization:'Bearer '+auth}:{}},body:JSON.stringify(body)})}
test('complete flow keeps pending text private, blocks unauthorized moderation and exposes after approval',async()=>{
 const handler=createCommentsHandler({store:memory(),token,enabled:true,allow:async()=>true});
 const created=await handler(req({action:'submit',page,name:'Reader',body:'A thought',session:alice}));assert.equal(created.status,201);const item=(await created.json()).comment;
 assert.equal((await (await handler(req({action:'list',page,session:bob}))).json()).comments.length,0);
 assert.equal((await (await handler(req({action:'list',page,session:alice}))).json()).comments.length,1);
 assert.equal((await handler(req({action:'pending'}))).status,401);
 assert.equal((await handler(req({action:'moderate',id:item.id,page:'/writing/one',status:'approved'},'wrong'))).status,401);
 assert.equal((await handler(req({action:'moderate',id:item.id,page:'/writing/one',status:'approved'},token))).status,200);
 assert.equal((await (await handler(req({action:'list',page,session:bob}))).json()).comments[0].body,'A thought');
 assert.equal((await handler(req({action:'pending'},token,'https://bad.example'))).status,403);
});
test('disabled service, oversized content and denied rate fail closed',async()=>{
 const opts={store:memory(),token,allow:async()=>false};assert.equal((await createCommentsHandler({...opts,enabled:false})(req({action:'list',page}))).status,503);
 const h=createCommentsHandler({...opts,enabled:true});assert.equal((await h(req({action:'submit',page,name:'x',body:'x',session:alice}))).status,429);assert.equal((await h(req({action:'submit',body:'x'.repeat(20000)}))).status,413);
});
test('UTF-8 request budget accepts the full permitted Cyrillic and CJK text',async()=>{
 const h=createCommentsHandler({store:memory(),token,enabled:true,allow:async()=>true});
 for(const body of ['я'.repeat(3000),'漢'.repeat(3000)]){
  const r=await h(req({action:'submit',page,name:'Читатель',body,session:alice}));
  assert.equal(r.status,201);assert.equal((await r.json()).comment.body,body);
 }
});
