import {requireOwner} from '../../../checkout/lib/owner.mjs';
import {ownerThread} from '../../../checkout/lib/chat.mjs';
import {json, safeError} from '../../../checkout/lib/http.mjs';
// One conversation. Reading it clears its unread count.
export async function onRequestGet({request, env}) {
  try {
    requireOwner(request, env);
    const id = new URL(request.url).searchParams.get('id') || '';
    return json(await ownerThread(env, id));
  } catch (error) {
    return safeError(error);
  }
}
