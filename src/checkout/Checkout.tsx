import React,{useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {ETSY_LISTINGS} from '../data/etsyListings';
import {PACT_LISTINGS,SHOW_PHYSICAL_PACTS} from '../data/pacts';
import {trackMetaInitiateCheckout,trackMetaPurchase} from '../metaPixel';
import './checkout.css';
declare global{interface Window{Razorpay:any}}
type Cur='USD'|'INR';
const fmt=(minor:number,cur:Cur)=>new Intl.NumberFormat(cur==='INR'?'en-IN':'en-US',{style:'currency',currency:cur}).format(minor/100);
const STATUS_FAIL="Your payment didn't go through and you were not charged.";
export default function Checkout(){
 const {slug}=useParams();
 // A pact is bought through this same page, so resolve its slug too. Only the title, the image and the words are
 // used here; the amount always comes from the catalog and is recomputed again on the server.
 const reading=ETSY_LISTINGS.find(p=>p.slug===slug);
 const pact=reading?undefined:PACT_LISTINGS.find(x=>x.slug===slug&&(SHOW_PHYSICAL_PACTS||x.kind==='digital'));
 const isPact=!!pact;
 const product=reading??(pact?{slug:pact.slug,title:pact.title,img:pact.images[0]}:undefined);
 const [catalog,setCatalog]=useState<any>(null),[currency,setCurrency]=useState<Cur>('USD'),[order,setOrder]=useState<any>(null),[message,setMessage]=useState(''),[failure,setFailure]=useState(''),[busy,setBusy]=useState(false),[confirming,setConfirming]=useState(false),[loaded,setLoaded]=useState(false),[refusal,setRefusal]=useState('');
 // A saved order belongs to this page only when it was created for this product. Any other order is ignored here,
 // so a pending order for one reading can never be shown or paid for under another product's address.
 const mine=(o:any)=>!!o&&o.product_slug===slug;
 async function refresh(){try{const r=await fetch('/api/checkout/status?slug='+encodeURIComponent(slug||''));if(r.ok){const o=(await r.json()).order;if(mine(o)){setOrder(o);if(o.currency)setCurrency(o.currency);return o}}}catch{}setOrder(null);return null}
 useEffect(()=>{(async()=>{const o=await refresh();try{const r=await fetch('/api/checkout/catalog?slug='+encodeURIComponent(slug||''));if(!r.ok)throw 0;const c=await r.json();setCatalog(c);if(c.reason==='price_not_set'||c.reason==='unknown_product')setRefusal(c.reason);if(!o)setCurrency('USD')}catch{setMessage('Checkout is not available right now. No payment has been started.')}setLoaded(true)})()},[slug]);
 // Purchase fires once per order, from the paid state: value, currency and content ids only, and the
 // event ID is the order ID so a reload or a return visit never counts the same sale twice.
 useEffect(()=>{if(!mine(order)||order.payment_status!=='paid')return;
  const fire=()=>trackMetaPurchase(String(order.id),{content_ids:[String(order.product_slug||slug||'')],content_name:order.product_title,content_type:'product',value:order.amount_minor/100,currency:order.currency,num_items:1});
  fire();
  // A buyer who pays before choosing Accept still gets counted if they accept on this page.
  window.addEventListener('studio-consent-changed',fire);
  return ()=>window.removeEventListener('studio-consent-changed',fire);
 },[order]);
 const prices=catalog?.products?.[0]?.prices||{};const locked=mine(order)&&order.payment_status==='pending';
 const amount:number|undefined=locked?order.amount_minor:prices[currency];const money=amount?fmt(amount,currency):'';
 const paid=mine(order)&&order?.payment_status==='paid';
 const itemLabel=isPact?'Personal PDF pact':'Personal PDF reading';
 const kindLabel=isPact?'Digital pact':'Digital reading';
 const what=isPact?'pact':'reading';
  if(!product)return <div className="checkout-shell checkout-live"><p style={{padding:40}}>Reading not found. <Link to="/shop">See all readings</Link></p></div>;
 async function loadScript(){if(window.Razorpay)return;await new Promise<void>((ok,no)=>{const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=()=>ok();s.onerror=()=>no(Error('The secure payment window could not load. Check your connection and try again. You have not been charged.'));document.head.appendChild(s)})}
 async function openPayment(created:any,prefill?:{name?:string;email?:string}){
  await loadScript();
  const rp=new window.Razorpay({key:created.keyId,order_id:created.gatewayOrderId,amount:created.amount,currency:created.currency,name:'The Psychic Studio',description:isPact?'Pact PDF by email within 24 hours':'Personal tarot reading · PDF by email within 24 hours',image:'https://thepsychicstudio.com/brand/psychic-studio-mark.png',theme:{color:'#3d5941'},prefill,
   handler:async(result:any)=>{setFailure('');setConfirming(true);setMessage('Confirming your payment. Please do not pay again.');try{const r=await fetch('/api/checkout/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(result)});if(!r.ok)throw 0;await refresh();setMessage('')}catch{setMessage('We are still confirming your payment. Do not pay again. Your order is saved; refresh in a minute or contact the studio with your order number.')}finally{setConfirming(false)}},
   modal:{ondismiss:()=>setMessage('Payment window closed. Nothing was charged. Use the button below to continue with the same order.')}});
  rp.on('payment.failed',(res:any)=>{const why=res?.error?.description;setMessage('');setFailure(`${STATUS_FAIL}${why?' Reason: '+why.replace(/\.$/,'')+'.':''} Try another card or payment method.`)});
  trackMetaInitiateCheckout(String(created.id),{content_ids:[created.productSlug],content_name:created.productTitle,content_type:'product',value:created.amount/100,currency:created.currency,num_items:1});
  rp.open();await refresh();
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(busy||!amount)return;setBusy(true);setMessage('');setFailure('');const d=new FormData(e.currentTarget);
  try{const r=await fetch('/api/checkout/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug,currency,requestId:crypto.randomUUID(),name:d.get('name'),email:d.get('email'),question:d.get('question'),dateOfBirth:d.get('dob'),adult:d.get('agree')==='on',acceptTerms:d.get('agree')==='on'})});const created=await r.json();if(!r.ok)throw Error(r.status===429?'Too many attempts. Please wait a few minutes and try again.':'We could not start the payment. Nothing was charged. Please check your details and try again.');await openPayment(created,{name:String(d.get('name')),email:String(d.get('email'))});}
  catch(err){setMessage(err instanceof Error?err.message:'Checkout is unavailable.');await refresh()}finally{setBusy(false)}}
 async function resume(){setBusy(true);setFailure('');setMessage('Checking your order. No new order will be created.');try{const r=await fetch('/api/checkout/resume',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug})});const c=await r.json();if(!r.ok)throw Error('We could not reopen this payment. Please contact the studio with your order number.');await refresh();if(c.status==='paid'){setMessage('');return}if(c.status==='confirmation_pending'){setMessage('Your payment is still being confirmed. Do not pay again.');return}setMessage('');await openPayment(c,{name:order?.customer_name,email:order?.customer_email})}catch(err){setMessage(err instanceof Error?err.message:'Unable to reopen payment.')}finally{setBusy(false)}}

 const priceText=amount?money:(refusal?'Not priced':'...');
 const summary=<aside className="co-summary" aria-label="Order summary"><div className="co-product"><img src={product.img.replace(/\.webp$/,"-400.webp")} alt="" width={84} height={84}/><div><p className="co-eyebrow">{kindLabel}</p><h2>{product.title}</h2></div></div>
  <dl className="co-lines"><div><dt>{itemLabel}</dt><dd>{priceText}</dd></div><div className="co-total"><dt>Total today ({currency})</dt><dd>{priceText}</dd></div></dl>
  <ul className="co-facts"><li><b>PDF by email</b> within 24 hours, 72 hours at most.</li><li><b>Prepared by hand</b> for your question, never automated.</li><li><b>Full refund</b> if it is not delivered within 72 hours. <Link to="/refund-policy">Refund policy</Link></li></ul></aside>;

 const timeline=(s:number)=>{const steps=['Payment received','Reading prepared','PDF emailed to you'];return <ol className="co-timeline">{steps.map((t,i)=><li key={t} className={i<s?'done':i===s?'now':''}><span>{i<s?'✓':i+1}</span><div><b>{t}</b><small>{i===0?'Confirmed':i===1?'We start now. Usually within 24 hours.':'Sent to '+(order?.customer_email||'your email')+'. Maximum 72 hours.'}</small></div></li>)}</ol>};

 return <div className="checkout-shell checkout-live co-page"><header className="checkout-brand"><Link to="/">THE PSYCHIC STUDIO</Link><span>Secure checkout</span></header>
 <main className="co-grid"><section className="co-main">
 {paid?<div className="co-success" role="status"><div className="co-tick" aria-hidden="true">✓</div><h1>Thank you. Your order is paid.</h1><p className="co-lead">Your order number is <strong className="co-order-id">{order.id}</strong>. Keep it for any question about your {what}.</p><div className="co-card"><h2>{order.product_title}</h2><p className="co-muted">{fmt(order.amount_minor,order.currency)} paid · {order.currency}</p>{timeline(1)}<p className="co-note">We do not send an automatic confirmation email. Your finished PDF will be emailed to <strong>{order.customer_email}</strong>. Check spam if you do not see it.</p></div><Link className="co-secondary" to="/shop">Browse more readings</Link></div>
 :locked?<div className="co-card"><p className="co-eyebrow">Order {order.id}</p><h1>Finish your payment</h1><p className="co-lead">Your details are saved. Continue with the same order, no new order will be created.</p><dl className="co-saved"><dt>Name</dt><dd>{order.customer_name}</dd><dt>Email for your PDF</dt><dd>{order.customer_email}</dd><dt>Your question</dt><dd style={{whiteSpace:'pre-wrap'}}>{order.customer_question}</dd></dl>{failure&&<p className="co-error" role="alert">{failure}</p>}{message&&<p className="co-info" role="status">{message}</p>}<button className="co-pay" onClick={resume} disabled={busy||confirming}>{busy?'Opening secure payment...':`Pay ${fmt(order.amount_minor,order.currency)} securely`}</button><p className="co-trust">Secured by Razorpay. Cards accepted. Your bank may show this as an international charge.</p></div>
 :refusal?<div className="co-card"><p className="co-eyebrow">{isPact?'Your pact':'Your reading'}</p><h1>This {what} cannot be paid for yet</h1><p className="co-lead">{refusal==='price_not_set'?`No price is set for this ${what}, so payment cannot start and nothing has been charged.`:`This ${what} is not available to order. Nothing has been charged.`} Please <Link to="/contact">contact the studio</Link> if you would like to order it.</p></div>
 :<><p className="co-eyebrow">{isPact?'Your pact':'Your reading'}</p><h1>Tell us what to look at</h1><p className="co-lead">Four short fields, then you pay. Your PDF is prepared by hand and emailed within 24 hours.</p>
  <form className="co-form" onSubmit={submit}>
  <label>Your name<input name="name" required maxLength={120} autoComplete="name"/></label>
  <label>Email for your PDF<input name="email" type="email" required autoComplete="email" inputMode="email"/><small>Check it carefully. We send your reading here.</small></label>
  <label><span>Date of birth <i>(optional)</i></span><input name="dob" type="date" max={new Date().toISOString().slice(0,10)} autoComplete="bday"/></label>
  <label>Your question<textarea name="question" required minLength={5} maxLength={4000} rows={4} placeholder="What would you like clarity on?"/><small>No passwords or account numbers.</small></label>
  <label className="co-check"><input name="agree" type="checkbox" required/><span>I am 18 or older. I agree to the <Link to="/terms">terms</Link>, <Link to="/privacy-policy">privacy policy</Link> and <Link to="/refund-policy">refund policy</Link>. Readings are for reflection and entertainment.</span></label>
  {failure&&<p className="co-error" role="alert">{failure}</p>}{message&&<p className="co-info" role="status">{message}</p>}
  <div className="co-paybar"><button className="co-pay" disabled={busy||confirming||!amount||!loaded}>{busy?'Opening secure payment...':amount?`Pay ${money} securely`:'Loading price...'}</button><p className="co-trust">Secured by Razorpay. Visa and Mastercard accepted. Prices are in US dollars. Your bank may convert the charge to your own currency and show it as an international payment.</p></div></form></>}
 </section>{summary}</main>
 <footer className="checkout-footer">Questions or payment trouble? <a href="mailto:contact.thepsychicstudio@gmail.com">Contact the studio</a></footer></div>;
}
