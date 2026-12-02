import {get, put, BlobPreconditionFailedError} from '@vercel/blob';
import {createHash} from 'node:crypto';
import {validPage} from './comments-core.mjs';

// Aggregate counts only: no visitor, author, session or account identifiers.
export function createLikeStore(client = {get, put}) {
  const path = page => {
    if (!validPage(page)) throw new Error('Invalid page');
    return 'likes-v1/' + createHash('sha256').update(page).digest('hex') + '.json';
  };
  async function read(key) {
    const result = await client.get(key, {access: 'private', useCache: false});
    if (!result || result.statusCode === 404) return {count: 0};
    if (result.statusCode !== 200) throw new Error('Likes unavailable');
    const {count} = JSON.parse(await new Response(result.stream).text());
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid count');
    return {count, etag: result.blob.etag};
  }
  return {
    async count(page) { return (await read(path(page))).count; },
    async increment(page) {
      const key = path(page);
      for (let attempt = 0; attempt < 8; attempt++) {
        const {count, etag} = await read(key);
        if (count === Number.MAX_SAFE_INTEGER) throw new Error('Count limit');
        try {
          await client.put(key, JSON.stringify({count: count + 1}), {
            access: 'private', addRandomSuffix: false, contentType: 'application/json',
            ...(etag ? {allowOverwrite: true, ifMatch: etag} : {allowOverwrite: false}),
          });
          return count + 1;
        } catch (error) {
          if (!(error instanceof BlobPreconditionFailedError) && !error.message?.includes('already exists')) throw error;
        }
      }
      throw new Error('Please try again');
    },
  };
}
