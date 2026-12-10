import {CheckoutError} from './payment.mjs';
// Transactional email adapter (Resend HTTP API, free tier). Fails closed: with no key configured the
// outbox keeps its rows and nothing is attempted, so enabling email is one secret, not a code change.
const ENDPOINT='https://api.resend.com/emails';
export function emailConfig(env){
 const key=env.RESEND_API_KEY,from=env.ORDER_EMAIL_FROM,alert=env.ORDER_ALERT_TO;
 if(typeof key!=='string'||key.length<8)return null;
 if(typeof from!=='string'||!/^[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+$|^.+<[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+>$/.test(from))return null;
 if(typeof alert!=='string'||!/^[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+$/.test(alert))return null;
 return {key,from,alert};
}
export async function sendEmail(env,{to,subject,text},{fetcher=fetch}={}){
 const config=emailConfig(env);
 if(!config)throw new CheckoutError('email_unavailable');
 if(typeof to!=='string'||!/^[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+$/.test(to)||to.length>254)throw new CheckoutError('invalid_input');
 if(typeof subject!=='string'||!subject.length||subject.length>200||typeof text!=='string'||!text.length||text.length>20000)throw new CheckoutError('invalid_input');
 const response=await fetcher(ENDPOINT,{method:'POST',headers:{Authorization:`Bearer ${config.key}`,'Content-Type':'application/json'},body:JSON.stringify({from:config.from,to:[to],subject,text}),signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new CheckoutError('email_rejected');
 const body=await response.json().catch(()=>({}));
 if(typeof body.id!=='string'||!body.id)throw new CheckoutError('email_rejected');
 return {id:body.id};
}
