import test from 'node:test';
import assert from 'node:assert/strict';
import {createCommentService, validModeratorToken, validPage} from '../src/lib/comments-core.mjs';
function memory() {let records=new Map();return {async create(x){records.set(x.id,x)},async list(){return [...records.values()]},async get(id){return records.get(id)},async update(x){records.set(x.id,x)}}}
test('pending comments are visible only to their session until approved',async()=>{
 const service=createCommentService(memory()),a='a'.repeat(64),b='b'.repeat(64),page='/writing/example';
 const item=await service.submit({page,name:'Reader',body:'Hello',session:a});
 assert.equal(item.status,'pending');assert.equal('ownerHash' in item,false);
 assert.equal((await service.list({page,session:a})).length,1);
 assert.equal((await service.list({page,session:b})).length,0);
 assert.equal((await service.list({page})).length,0);
 assert.equal((await service.list({page:'/writing/other',session:a})).length,0);
 await service.moderate({id:item.id,page,status:'approved'});
 assert.equal((await service.list({page,session:b}))[0].body,'Hello');
 await assert.rejects(()=>service.moderate({id:item.id,page,status:'rejected'}));
});
test('rejected comments are hidden even from their author and validation fails closed',async()=>{
 const service=createCommentService(memory()),session='a'.repeat(64),page='/books/example';
 const item=await service.submit({page,name:'N',body:'B',session});
 await service.moderate({id:item.id,page,status:'rejected'});
 assert.deepEqual(await service.list({page,session}),[]);
 await assert.rejects(()=>service.submit({page:'https://elsewhere.test',name:'N',body:'B',session}));
 await assert.rejects(()=>service.submit({page,name:'N',body:'B',session:'bad'}));
 assert.equal(validModeratorToken('x','x'),false);
 assert.equal(validModeratorToken('a'.repeat(32),'a'.repeat(32)),true);
 assert.equal(validModeratorToken('b'.repeat(32),'a'.repeat(32)),false);
});
test('page lookup asks storage for a single page, never the full moderation queue',async()=>{
 const store=memory(),original=store.list;let observed;
 store.list=async page=>{observed=page;return original()};
 const service=createCommentService(store),page='/writing/example';
 await service.submit({page,name:'Reader',body:'Hello',session:'a'.repeat(64)});
 await service.list({page,session:'b'.repeat(64)});
 assert.equal(observed,page);
});

test('existing case-sensitive video routes accept reactions without changing their IDs',async()=>{
 for(const page of ['/writing/videos/g4YEousQIag','/writing/videos/A_b-CdEf123','/fr/writing/videos/g4YEousQIag']){
  assert.equal(validPage(page),true);
  const service=createCommentService(memory());const item=await service.submit({page,name:'Reader',body:'Video comment',session:'a'.repeat(64)});
  assert.equal(item.page,page);assert.equal((await service.list({page,session:'a'.repeat(64)})).length,1);
 }
 assert.equal(validPage('/writing/videos/../../secrets'),false);
 assert.equal(validPage('/writing/videos/g4YEousQIag?user=1'),false);
});
