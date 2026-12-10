import {requireOwner} from '../../../checkout/lib/owner.mjs';
import {ownerReply} from '../../../checkout/lib/chat.mjs';
import {json, sameOrigin, jsonBody, safeError} from '../../../checkout/lib/http.mjs';
// Owner reply. Links are allowed here; only the buyer's side is link-free.
export async function onRequestPost({request, env}) {
  try {
    sameOrigin(request);
    requireOwner(request, env);
    const body = await jsonBody(request, 8192);
    return json(await ownerReply(env, body.id, body.text));
  } catch (error) {
    return safeError(error);
  }
}
