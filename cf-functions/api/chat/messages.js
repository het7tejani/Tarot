import {currentSession, buyerMessages, sendBuyerMessage, alertOwner} from '../../../checkout/lib/chat.mjs';
import {sameOrigin, jsonBody, json} from '../../../checkout/lib/http.mjs';
import {chatError} from './_shared.js';

// The buyer's own thread only. `after` is a message sequence cursor, so polling returns just the new rows.
export async function onRequestGet({request, env}) {
  try {
    const session = await currentSession(request, env);
    const after = Number(new URL(request.url).searchParams.get('after') || 0);
    const result = await buyerMessages(env, session, after);
    return json(result);
  } catch (error) {
    return chatError(error);
  }
}

export async function onRequestPost({request, env, waitUntil}) {
  try {
    sameOrigin(request);
    const session = await currentSession(request, env);
    const body = await jsonBody(request, 8192);
    const result = await sendBuyerMessage(env, session, body.text);
    const alert = alertOwner(env, result.thread, result.message.body).catch(() => ({sent: false}));
    if (typeof waitUntil === 'function') waitUntil(alert);
    return json({message: result.message});
  } catch (error) {
    return chatError(error);
  }
}
