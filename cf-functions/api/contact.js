import {emailConfig,sendEmail} from '../../checkout/lib/email.mjs';
import {allowRequest} from '../../checkout/lib/rate-limit.mjs';
import {json,sameOrigin,jsonBody,safeError} from '../../checkout/lib/http.mjs';
import {CheckoutError} from '../../checkout/lib/payment.mjs';
// Public enquiry form. Nothing is stored: the message is emailed to the studio and the sender gets a copy of the address
// they typed so a reply is one click away. Fails closed when email is not configured.
export async function onRequestPost({request,env}){
 try{
  sameOrigin(request);
  if(!await allowRequest(env,request,'contact-form',3))return json({error:'try_later'},429);
  const body=await jsonBody(request,8000);
  if(!body||typeof body!=='object'||Array.isArray(body))throw new CheckoutError('invalid_input');
  const name=typeof body.name==='string'?body.name.trim():'';
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  const message=typeof body.message==='string'?body.message.trim():'';
  if(name.length<1||name.length>120)throw new CheckoutError('invalid_input');
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new CheckoutError('invalid_input');
  if(message.length<10||message.length>4000)throw new CheckoutError('invalid_input');
  const config=emailConfig(env);
  if(!config)return json({error:'email_unavailable'},503);
  const text=[
   'New message from the studio contact form.',
   '',
   'Name: '+name,
   'Email: '+email,
   '',
   message,
   '',
   'Reply to this address directly: '+email
  ].join('\n');
  await sendEmail(env,{to:config.alert,subject:'Contact form: '+name.slice(0,80),text});
  return json({sent:true});
 }catch(error){return safeError(error)}
}
