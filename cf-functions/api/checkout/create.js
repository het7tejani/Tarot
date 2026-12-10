import {checkoutConfig} from '../../../checkout/lib/config.mjs';
import {priceFor,CURRENCIES} from '../../../checkout/lib/pricing.mjs';
import {allowRequest,allowKey} from '../../../checkout/lib/rate-limit.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {ETSY_LISTINGS} from '../../../src/data/etsyListings.ts';
import {validateCustomer,opaqueToken,CheckoutError} from '../../../checkout/lib/payment.mjs';
import {createGatewayOrder} from '../../../checkout/lib/gateway.mjs';
import {json,sameOrigin,jsonBody,safeError} from '../../../checkout/lib/http.mjs';
export async function createOrder({request,env}){
 let accessCookie;
 try{
  const {keyId,mode,currencies}=checkoutConfig(env);sameOrigin(request);
  // A deployed rate limiter and abuse controls are required before enabling even a shared test preview.
  if(!await allowRequest(env,request,'checkout-create',5))return json({error:'try_later'},429);
  const input=await jsonBody(request);const customer=validateCustomer(input);
  // Per-email and whole-shop caps on top of the per-IP limit: each accepted attempt creates a real gateway order.
  if(!await allowKey(env,'checkout-create-email',customer.email,3))return json({error:'try_later'},429);
  if(!await allowKey(env,'checkout-create-daily','all',60,Date.now(),86400000))return json({error:'try_later'},429);
  // Currency is a choice, not a price. The amount below always comes from the server tables.
  const currency=input.currency===undefined?'USD':input.currency;
  if(!CURRENCIES.includes(currency)||!currencies.includes(currency))throw new CheckoutError('invalid_input');
  if(!/^[a-f0-9-]{36}$/.test(input.requestId||''))throw new CheckoutError('invalid_input');
  const product=ETSY_LISTINGS.find(item=>item.slug===input.slug);if(!product)throw new CheckoutError('unknown_product');
  const previous=await env.ORDER_DB.prepare('SELECT id FROM orders WHERE client_request_id=?').bind(input.requestId).first();
  // Never issue a second gateway order after an uncertain response. Operator reconciliation must resolve it.
  if(previous)return json({error:'request_already_received'},409);
  const now=Date.now();const id=randomUUID();const token=opaqueToken();
  const quote=priceFor(product,currency,env);
  const order={id,slug:product.slug,...quote};
  await env.ORDER_DB.batch([
   env.ORDER_DB.prepare('INSERT INTO orders(id,client_request_id,product_slug,product_title,amount_minor,currency,customer_name,customer_email,customer_question,customer_dob,terms_version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,input.requestId,product.slug,product.title,order.amount_minor,order.currency,customer.name,customer.email,customer.question,customer.dateOfBirth||null,mode==='live'?env.ORDER_TERMS_VERSION:'checkout-draft-2026-11-25',now,now),
   env.ORDER_DB.prepare('INSERT INTO access_tokens(token_hash,order_id,expires_at) VALUES(?,?,?)').bind(createHash('sha256').update(token).digest('hex'),id,now+30*24*60*60*1000)
  ]);
  accessCookie=`guest_order=${token}; Secure; HttpOnly; SameSite=Strict; Path=/api/checkout; Max-Age=2592000`;
  const remote=await createGatewayOrder(env,order,{customer});
  await env.ORDER_DB.prepare('UPDATE orders SET gateway_order_id=?,updated_at=? WHERE id=? AND gateway_order_id IS NULL').bind(remote.id,Date.now(),id).run();
  // Token is a bearer secret. Store only its hash, keep it out of URLs, logs and analytics.
  const response=json({id,keyId,gatewayOrderId:remote.id,amount:order.amount_minor,currency:order.currency,productTitle:product.title,productSlug:product.slug});
  response.headers.set('Set-Cookie',accessCookie);
  return response;
 }catch(error){const response=safeError(error);if(accessCookie)response.headers.set('Set-Cookie',accessCookie);return response;}
}

export const onRequestPost=context=>createOrder(context);
