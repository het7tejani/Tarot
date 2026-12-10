import {requireOwner} from '../../../checkout/lib/owner.mjs';
import {ownerSetBlocked} from '../../../checkout/lib/chat.mjs';
import {json, sameOrigin, jsonBody, safeError} from '../../../checkout/lib/http.mjs';
// Block or unblock one buyer thread.
export async function onRequestPost({request, env}) {
  try {
    sameOrigin(request);
    requireOwner(request, env);
    const body = await jsonBody(request, 1024);
    return json(await ownerSetBlocked(env, body.id, body.blocked === true));
  } catch (error) {
    return safeError(error);
  }
}
