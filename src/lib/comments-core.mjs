import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';

const hash = value => createHash('sha256').update(value).digest('hex');
const sessionPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[a-f0-9]{32}$/;
const pagePattern = /^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\/?$/;
const videoPagePattern = /^\/(?:en\/|fr\/|uk\/)?writing\/videos\/[A-Za-z0-9_-]{11}\/?$/;
const publicComment = ({id,page,name,body,createdAt,status}) => ({id,page,name,body,createdAt,status});

export function validPage(page) {
  return typeof page === 'string' && page.length <= 240 && (pagePattern.test(page) || videoPagePattern.test(page)) &&
    (/^\/(?:(?:en|fr|uk)\/)?(?:writing|books|work|ecosystems)\//.test(page) ||
     ['/books','/writing','/focus','/systems','/good-dogs-of-the-apocalypse'].includes(page));
}

export function createCommentService(store) {
  return {
    async submit({page,name,body,session}) {
      if (!validPage(page) || !sessionPattern.test(session || '')) throw new Error('Invalid page or session');
      if (typeof name !== 'string' || typeof body !== 'string') throw new Error('Name and comment required');
      name = name.trim(); body = body.trim();
      if (!name || name.length > 80 || !body || body.length > 3000) throw new Error('Invalid name or comment');
      const item={id:randomBytes(16).toString('hex'),page,name,body,createdAt:new Date().toISOString(),status:'pending',ownerHash:hash(session)};
      await store.create(item);
      return publicComment(item);
    },
    async list({page,session}) {
      if (!validPage(page)) throw new Error('Invalid page');
      const owner = sessionPattern.test(session || '') ? hash(session) : null;
      return (await store.list(page)).filter(x=>x.page===page && (x.status==='approved' || (owner && x.status==='pending' && x.ownerHash===owner))).map(publicComment);
    },
    async pending() { return (await store.list()).filter(x=>x.status==='pending').map(publicComment); },
    async moderate({id,page,status}) {
      if (!validPage(page) || !idPattern.test(id || '') || !['approved','rejected'].includes(status)) throw new Error('Invalid moderation action');
      const item=await store.get(id,page); if (!item || item.page !== page) throw new Error('Comment not found');
      if (item.status !== 'pending') throw new Error('Comment already moderated');
      await store.update({...item,status});
      return publicComment({...item,status});
    },
  };
}

export function validModeratorToken(supplied, expected) {
  if (typeof supplied!=='string' || typeof expected!=='string' || expected.length<32) return false;
  return timingSafeEqual(Buffer.from(hash(supplied)),Buffer.from(hash(expected)));
}
