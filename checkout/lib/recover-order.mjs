import {CheckoutError} from './payment.mjs';
import {quoteFor} from './products.mjs';
// Backup path for order.paid. A paid Razorpay order whose local row was never linked (crash between the
// gateway call and the database update) is linked or rebuilt from the gateway's own copy, never from the webhook body.
export async function findOrRecoverOrder(env,gatewayOrder,products,{now=Date.now()}={}){
 const db=env.ORDER_DB;
 const found=await db.prepare('SELECT * FROM orders WHERE gateway_order_id=?').bind(gatewayOrder.id).first();
 if(found)return found;
 const id=String(gatewayOrder.receipt||'');
 if(!/^[a-f0-9-]{36}$/.test(id))return null;
 const n=gatewayOrder.notes||{};
 if(n.internal_order_id!==id)return null;
 const existing=await db.prepare('SELECT * FROM orders WHERE id=?').bind(id).first();
 if(existing){
  if(existing.gateway_order_id||existing.amount_minor!==gatewayOrder.amount||existing.currency!==gatewayOrder.currency)return null;
  await db.prepare('UPDATE orders SET gateway_order_id=?,updated_at=? WHERE id=? AND gateway_order_id IS NULL').bind(gatewayOrder.id,now,id).run();
  return db.prepare('SELECT * FROM orders WHERE id=?').bind(id).first();
 }
 const product=products.find(p=>p.slug===n.reading_id);if(!product)return null;
 const quote=quoteFor(product,gatewayOrder.currency,env,(gatewayOrder.created_at?gatewayOrder.created_at*1000:Date.now()));
 if(quote.amount_minor!==gatewayOrder.amount||quote.currency!==gatewayOrder.currency)throw new CheckoutError('payment_mismatch');
 if(!n.buyer_name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(n.buyer_email||''))return null;
 await db.prepare('INSERT OR IGNORE INTO orders(id,client_request_id,product_slug,product_title,amount_minor,currency,customer_name,customer_email,customer_question,customer_dob,gateway_order_id,terms_version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,'recovered-'+id,product.slug,product.title,quote.amount_minor,quote.currency,String(n.buyer_name).slice(0,120),String(n.buyer_email).toLowerCase(),String(n.question||'(question was shortened in gateway notes, ask the buyer)').slice(0,4000),/^\d{4}-\d{2}-\d{2}$/.test(n.buyer_dob||'')?n.buyer_dob:null,gatewayOrder.id,env.ORDER_TERMS_VERSION||'checkout-draft-2026-11-25',now,now).run();
 await db.prepare('INSERT INTO admin_audit(id,actor_id,order_id,action,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),'gateway',id,'order_recovered_from_gateway',now).run();
 return db.prepare('SELECT * FROM orders WHERE id=?').bind(id).first();
}
