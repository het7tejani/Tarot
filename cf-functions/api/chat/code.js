import {requestCode} from '../../../checkout/lib/chat.mjs';
import {sameOrigin, jsonBody, json} from '../../../checkout/lib/http.mjs';
import {chatError, clientIp} from './_shared.js';
// Step 1: buyer asks for a 6-digit sign-in code by email.
export async function onRequestPost({request, env}) {
  try {
    sameOrigin(request);
    const body = await jsonBody(request, 1024);
    await requestCode(env, {email: body.email, ip: clientIp(request)});
    return json({sent: true});
  } catch (error) {
    return chatError(error);
  }
}
