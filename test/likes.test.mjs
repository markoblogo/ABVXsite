import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BlobPreconditionFailedError} from '@vercel/blob';
import {createLikeStore} from '../src/lib/likes-store.mjs';
import {createLikesHandler} from '../src/lib/likes-handler.mjs';

function blobClient() {
  const records = new Map(); let revision = 0;
  return {records, async get(key) {
    const saved = records.get(key); if (!saved) return null;
    return {statusCode: 200, stream: new Response(saved.value).body, blob: {etag: saved.etag}};
  }, async put(key, value, options) {
    const saved = records.get(key);
    if (options.ifMatch ? options.ifMatch !== saved?.etag : saved) throw new BlobPreconditionFailedError('Conflict');
    records.set(key, {value, etag: String(++revision)});
  }};
}
test('likes are aggregate only and concurrent writers do not lose increments', async () => {
  const client = blobClient(), store = createLikeStore(client), page = '/writing/test';
  assert.equal(await store.count(page), 0);
  const results = await Promise.all(Array.from({length: 6}, () => store.increment(page)));
  assert.deepEqual(results.sort((a,b) => a-b), [1,2,3,4,5,6]);
  assert.equal(await store.count(page), 6);
  assert.equal(await store.count('/books/test'), 0);
  for (const [key, record] of client.records) {
    assert.match(key, /^likes-v1\/[a-f0-9]{64}\.json$/);
    assert.deepEqual(Object.keys(JSON.parse(record.value)), ['count']);
  }
  await assert.rejects(() => store.increment('/api/secret'));
  await assert.rejects(() => store.increment('/writing/test?visitor=a'));
});
test('failed reads and exhausted conflicts never overwrite or invent counts', async () => {
  await assert.rejects(() => createLikeStore({get: async () => ({statusCode: 500})}).increment('/writing/test'));
  const client = blobClient(); client.put = async () => { throw new BlobPreconditionFailedError('Conflict'); };
  await assert.rejects(() => createLikeStore(client).increment('/writing/test'), /try again/);
});
function request(data, origin = 'https://abvx.xyz') {
  return new Request('https://abvx.xyz/api/likes', {method: 'POST', headers: {origin, 'Content-Type': 'application/json', 'x-vercel-forwarded-for': '127.0.0.1'}, body: JSON.stringify(data)});
}
test('handler rejects cross-origin, excessive bodies, invalid pages and rate limits', async () => {
  let increments = 0;
  const options = {enabled: true, token: 'x'.repeat(64), allow: async () => true,
    store: {count: async () => 0, increment: async () => ++increments}};
  const handler = createLikesHandler(options);
  assert.equal((await handler(request({action:'like',page:'/writing/test'},'https://bad.example'))).status,403);
  assert.equal((await handler(request({action:'like',page:'x'.repeat(2000)}))).status,413);
  assert.equal((await createLikesHandler({...options,enabled:false})(request({}))).status,503);
  assert.equal((await createLikesHandler({...options,allow:async()=>false})(request({action:'like',page:'/writing/test'}))).status,429);
  assert.equal(increments, 0);
  assert.deepEqual(await (await handler(request({action:'like',page:'/writing/test',session:'ignored'}))).json(), {count:1});
});
