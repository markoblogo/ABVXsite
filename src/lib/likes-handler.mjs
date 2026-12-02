const headers = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'};
const reply = (data, status = 200) => Response.json(data, {status, headers});
export function createLikesHandler({store, token, enabled, allow}) {
  return async request => {
    if (!enabled || typeof token !== 'string' || token.length < 32) return reply({error: 'Likes are temporarily unavailable.'}, 503);
    try {
      const origin = new URL(request.headers.get('origin') || '');
      const host = request.headers.get('host') || new URL(request.url).host;
      const protocol = request.headers.get('x-forwarded-proto') || new URL(request.url).protocol.replace(':', '');
      if (origin.host !== host || origin.protocol !== protocol + ':') return reply({error: 'Invalid request.'}, 403);
    } catch { return reply({error: 'Invalid request.'}, 403); }
    try {
      if (Number(request.headers.get('content-length') || 0) > 1024) return reply({error: 'Request too large.'}, 413);
      const reader = request.body?.getReader();
      if (!reader) return reply({error: 'Invalid request.'}, 400);
      const chunks = []; let size = 0;
      try {
        for (;;) {
          const {done, value} = await reader.read(); if (done) break;
          size += value.byteLength;
          if (size > 1024) { await reader.cancel(); return reply({error: 'Request too large.'}, 413); }
          chunks.push(value);
        }
      } finally { reader.releaseLock(); }
      const {action, page} = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!['count', 'like'].includes(action)) return reply({error: 'Invalid request.'}, 400);
      const ip = (request.headers.get('x-vercel-forwarded-for') || '').split(',')[0].trim();
      if (!await allow(ip, token, undefined, undefined, action === 'count' ? 'list' : 'like')) return reply({error: 'Please try again later.'}, 429);
      return reply({count: await store[action === 'count' ? 'count' : 'increment'](page)});
    } catch { return reply({error: 'Likes are temporarily unavailable.'}, 400); }
  };
}
