import {createLikesHandler} from '@/lib/likes-handler.mjs';
import {createLikeStore} from '@/lib/likes-store.mjs';
import {allowCommentRequest} from '@/lib/comments-rate.mjs';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  return createLikesHandler({store: createLikeStore(), token: process.env.COMMENTS_MODERATOR_TOKEN,
    enabled: process.env.LIKES_ENABLED === '1', allow: allowCommentRequest})(request);
}
