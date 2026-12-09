import {CheckoutError} from './payment.mjs';
import {checkoutConfig} from './config.mjs';
export async function gateway(env,path,{method='GET',body,fetcher=fetch}={}){
 checkoutConfig(env,{allowPaused:true});
 if(!/^\/(orders|payments)(\/[A-Za-z0-9_]+)?(\/payments)?$/.test(path))throw new CheckoutError('invalid_gateway_path');
 const response=await fetcher(`https://api.razorpay.com/v1${path}`,{method,headers:{Authorization:`Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new CheckoutError('gateway_unavailable');
 return response.json();
}
const clip=(value,max)=>String(value??'').slice(0,max);
// Razorpay notes: max 15 keys, 256 chars per value. The full question stays in the order database.
export function orderNotes(order,customer={}){
 return {internal_order_id:order.id,reading_id:clip(order.slug,100),currency:order.currency,buyer_name:clip(customer.name,120),buyer_email:clip(customer.email,200),buyer_dob:clip(customer.dateOfBirth,10),question:clip(customer.question,250),consent:'adult_and_terms_accepted'};
}
export async function createGatewayOrder(env,order,options={}){
 const {customer,...rest}=options;
 const result=await gateway(env,'/orders',{...rest,method:'POST',body:{amount:order.amount_minor,currency:order.currency,receipt:order.id,notes:orderNotes(order,customer)}});
 if(!/^order_[A-Za-z0-9]+$/.test(result.id||'')||result.amount!==order.amount_minor||result.currency!==order.currency||result.receipt!==order.id)throw new CheckoutError('gateway_order_mismatch');
 return result;
}
