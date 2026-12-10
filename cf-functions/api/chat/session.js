import {verifyCode, currentSession, revokeSession, sessionCookie, clearedSessionCookie} from '../../../checkout/lib/chat.mjs';
import {sameOrigin, jsonBody, json} from '../../../checkout/lib/http.mjs';
import {chatError, clientIp} from './_shared.js';

// Step 2: exchange the code for a session cookie. GET reports who is signed in.
export async function onRequestPost({request, env}) {
  try {
    sameOrigin(request);
    const body = await jsonBody(request, 2048);
    if (body.action === 'logout') {
      await revokeSession(request, env);
      return new Response(null, {status: 204, headers: {'Set-Cookie': clearedSessionCookie, 'Cache-Control': 'no-store'}});
    }
    if (body.action !== 'login') return json({error: 'invalid_input'}, 400);
    const result = await verifyCode(env, {email: body.email, code: body.code, ip: clientIp(request)});
    return new Response(JSON.stringify({signedIn: true, email: result.email}), {status: 200, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Set-Cookie': sessionCookie(result.token)}});
  } catch (error) {
    return chatError(error);
  }
}

export async function onRequestGet({request, env}) {
  try {
    const session = await currentSession(request, env);
    return json({signedIn: true, email: session.email});
  } catch (error) {
    return chatError(error);
  }
}
