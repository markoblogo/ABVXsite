import {createCommentsHandler} from '@/lib/comments-handler.mjs';
import {createCommentBlobStore} from '@/lib/comments-store.mjs';
import {allowCommentRequest} from '@/lib/comments-rate.mjs';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function POST(request:Request) {
 return createCommentsHandler({store:createCommentBlobStore(),token:process.env.COMMENTS_MODERATOR_TOKEN,enabled:process.env.COMMENTS_ENABLED==='1',allow:allowCommentRequest})(request);
}
