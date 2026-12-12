import {checkoutConfig} from '../../../checkout/lib/config.mjs';
import {applyPaymentHold} from '../../../checkout/lib/payment-holds.mjs';
import {verifySignature,CheckoutError} from '../../../checkout/lib/payment.mjs';
import {gateway} from '../../../checkout/lib/gateway.mjs';
import {json,boundedBody,safeError} from '../../../checkout/lib/http.mjs';
import {reconcileCaptured} from '../../../checkout/lib/reconcile.mjs';
import {findOrRecoverOrder} from '../../../checkout/lib/recover-order.mjs';
import {drainOutbox} from '../../../checkout/lib/outbox-drain.mjs';
import {listProducts} from '../../../checkout/lib/products.mjs';
const HANDLED=['payment.captured','order.paid','payment.failed','refund.created','refund.processed','payment.dispute.created'];
export async function onRequestPost(context){
 const {request,env}=context;
 try{
  checkoutConfig(env,{allowPaused:true});
  const raw=await boundedBody(request,65536);
  if(!verifySignature(env.RAZORPAY_WEBHOOK_SECRET,raw,request.headers.get('X-Razorpay-Signature')))throw new CheckoutError('invalid_signature');
  const event=JSON.parse(raw);const eventId=request.headers.get('X-Razorpay-Event-Id');
  if(!eventId||eventId.length>200)throw new CheckoutError('invalid_input');
  if(!HANDLED.includes(event.event))return json({received:true});
  const paymentId=event.payload?.payment?.entity?.id||event.payload?.refund?.entity?.payment_id||event.payload?.dispute?.entity?.payment_id;
  if(!/^pay_[A-Za-z0-9]+$/.test(paymentId||''))throw new CheckoutError('invalid_input');
  // Razorpay retries deliveries with the same event id. A processed event is acknowledged without touching the order again.
  const seen=await env.ORDER_DB.prepare('SELECT processed_at FROM gateway_events WHERE event_id=?').bind(eventId).first();
  if(seen?.processed_at)return json({received:true});
  const payment=await gateway(env,`/payments/${paymentId}`);
  let order;
  if(event.event==='order.paid'){
   // Backup for a missed payment.captured. Order and payment come from the gateway API, not from the signed body.
   const remote=await gateway(env,`/orders/${payment.order_id}`);
   order=await findOrRecoverOrder(env,remote,listProducts());
  }else order=await env.ORDER_DB.prepare('SELECT * FROM orders WHERE gateway_order_id=?').bind(payment.order_id).first();
  if(!order)throw new CheckoutError('not_found');
  await env.ORDER_DB.prepare('INSERT OR IGNORE INTO gateway_events(event_id,event_type,gateway_order_id,payment_id,received_at) VALUES(?,?,?,?,?)').bind(eventId,event.event,payment.order_id,payment.id,Date.now()).run();
  let state='processed',reason=null;
  if(event.event==='payment.failed'){
   // A failed attempt never changes the order: the buyer can retry on the same order. Keep a trail for the owner.
   const code=String(payment.error_code||event.payload?.payment?.entity?.error_code||'unknown').replace(/[^A-Za-z0-9_]/g,'').slice(0,60);
   await env.ORDER_DB.prepare('INSERT INTO admin_audit(id,actor_id,order_id,action,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),'gateway',order.id,'payment_failed:'+code,Date.now()).run();
   reason='payment_failed';
  }else{
   const result=['payment.captured','order.paid'].includes(event.event)?await reconcileCaptured(env.ORDER_DB,order,payment):await applyPaymentHold(env.ORDER_DB,order,payment,event.event);
   if(result.action==='exception'){state='exception';reason='payment_exception';}
  }
  await env.ORDER_DB.prepare('UPDATE gateway_events SET processed_at=?,state=?,reason=? WHERE event_id=?').bind(Date.now(),state,reason,eventId).run();
  // Confirmation and owner alert go out after the response; a failed send stays queued for retry.
  if(state==='processed')context.waitUntil?.(drainOutbox(env).catch(()=>{}));
  return json({received:true});
 }catch(error){return safeError(error);}
}
