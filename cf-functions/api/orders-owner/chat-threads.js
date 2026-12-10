import {requireOwner} from '../../../checkout/lib/owner.mjs';
import {ownerThreads} from '../../../checkout/lib/chat.mjs';
import {json, safeError} from '../../../checkout/lib/http.mjs';
// Owner inbox: every buyer thread with its unread count and the buyer's paid order, if any.
export async function onRequestGet({request, env}) {
  try {
    requireOwner(request, env);
    return json(await ownerThreads(env));
  } catch (error) {
    return safeError(error);
  }
}
