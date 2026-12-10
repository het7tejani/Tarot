import {claimNotification,finishNotification} from './outbox.mjs';
import {notificationDraft,ownerAlertDraft} from './notifications.mjs';
import {sendEmail,emailConfig} from './email.mjs';
// Drains queued order notifications. Idempotent by lease: a row is claimed once, sent once, and a failed
// send backs off instead of repeating. With email unconfigured it does nothing and leaves rows pending.
export async function drainOutbox(env,{limit=5,now=Date.now(),fetcher=fetch}={}){
 const config=emailConfig(env);
 if(!config)return {sent:0,skipped:'email_not_configured'};
 const results=[];
 for(let i=0;i<limit;i++){
  const claim=await claimNotification(env.ORDER_DB,now);
  if(!claim)break;
  let accepted=false,providerId=null,reason=null;
  try{
   const order=await env.ORDER_DB.prepare('SELECT * FROM orders WHERE id=?').bind(claim.order_id).first();
   if(!order)throw Error('order_missing');
   const message=claim.kind==='owner_alert'
    ?ownerAlertDraft(order)
    :notificationDraft(claim.kind,{orderReference:order.id,amountMinor:order.amount_minor,currency:order.currency});
   const recipient=claim.kind==='owner_alert'?config.alert:order.customer_email;
   const sent=await sendEmail(env,{to:recipient,subject:message.subject,text:message.text},{fetcher});
   accepted=true;providerId=sent.id;
  }catch(error){reason=error?.code||error?.message||'send_failed';}
  await finishNotification(env.ORDER_DB,claim,{accepted,providerId},now);
  results.push({id:claim.id,kind:claim.kind,accepted,reason});
 }
 return {sent:results.filter(r=>r.accepted).length,results};
}
