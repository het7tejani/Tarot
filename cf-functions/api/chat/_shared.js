import {CheckoutError} from '../../../checkout/lib/payment.mjs';
import {json} from '../../../checkout/lib/http.mjs';

// Chat errors keep the same private JSON shape as the rest of the site.
export function chatError(error) {
  if (error instanceof CheckoutError) {
    const map = {
      try_later: [429, 'try_later'],
      invalid_code: [400, 'invalid_code'],
      unauthorized: [401, 'unauthorized'],
      forbidden: [403, 'forbidden'],
      invalid_input: [400, 'invalid_input'],
      not_found: [404, 'not_found'],
      email_unavailable: [503, 'email_unavailable'],
      email_rejected: [503, 'email_unavailable'],
      chat_unavailable: [503, 'chat_unavailable'],
      checkout_unavailable: [503, 'chat_unavailable'],
    };
    const entry = map[error.code];
    if (entry) return json({error: entry[1]}, entry[0]);
  }
  return json({error: 'chat_unavailable'}, 503);
}

export function clientIp(request) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  return ip.length <= 128 ? ip : '';
}
