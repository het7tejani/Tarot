import React,{useEffect,useState} from 'react';
import { Link, useParams } from 'react-router-dom';
import { Layout } from './Layout';
import { SEOHead } from '../components/SEOHead';
import { TarotArtwork } from '../components/TarotArtwork';
import { PACTS, findPact, packPrice, packCompareAt, PACK_DISCOUNT_PERCENT } from '../data/pacts';
import { usd } from '../data/salePrice';
import { trackMeta } from '../metaPixel';
import './reading-etsy.css';
export const PactDetail: React.FC = () => {
 const {slug}=useParams();const p=findPact(slug);
 const [wide,setWide]=useState(false);useEffect(()=>{setWide(window.innerWidth>900)},[]);
 const [i,setI]=useState(0);
 useEffect(()=>{if(!p)return;trackMeta('ViewContent',{content_name:p.title,content_ids:[p.slug],content_type:'product',value:packPrice(p.slug),currency:'USD'});},[slug]);
 if(!p)return <Layout><div className="st-page wrap"><h1>Pact not found</h1><Link to="/shop">Explore the shop</Link></div></Layout>;
 const imgs=[...p.images,...(p.extraImages||[])];
 const go=(d:number)=>setI(v=>(v+d+imgs.length)%imgs.length);
 const finalPrice=packPrice(p.slug);const price=finalPrice===null?null:usd(finalPrice*100);const wasCents=packCompareAt(p.slug);const was=wasCents===null?null:usd(wasCents*100);
 // A pact with no price in PACK_PRICES shows no price and cannot be ordered: the checkout would refuse it too.
 const money=(s:string)=>{const v=packPrice(s);return v===null?null:usd(v*100)};const wasMoney=(s:string)=>{const v=packCompareAt(s);return v===null?null:usd(v*100)};
 const idx=PACTS.findIndex(x=>x.slug===p.slug);const more=[1,2,3,4].map(n=>PACTS[(idx+n)%PACTS.length]);const like=[1,2,3,4,5,6].map(n=>PACTS[(idx+n)%PACTS.length]);
 const trim=(s:string,n:number)=>{const c=s.slice(0,n);const sp=c.lastIndexOf(' ');return sp>n*0.6?c.slice(0,sp):c};
 const seoTitle=(()=>{const full=`${p.title} | The Psychic Studio`;if(full.length<=65)return full;if(p.title.length<=65)return p.title;return trim(p.title,65)})();
 const seoDesc=(()=>{const d=p.description.replace(/\s+/g,' ').trim();if(d.length<=170)return d;const cut=d.slice(0,167);return cut.slice(0,cut.lastIndexOf(' '))+'...'})();
 const serviceSchema={'@context':'https://schema.org','@type':'Product',name:p.title,description:p.description,image:`https://thepsychicstudio.com${imgs[0]}`,brand:{'@type':'Organization',name:'The Psychic Studio'},...(finalPrice===null?{}:{offers:{'@type':'Offer',price:finalPrice,priceCurrency:'USD',availability:'https://schema.org/InStock'}})};
 return <Layout seo={false}><SEOHead title={seoTitle} description={seoDesc} canonicalUrl={`https://thepsychicstudio.com/pacts/${p.slug}`} ogImage={`https://thepsychicstudio.com${imgs[0]}`} schema={serviceSchema}/>
 <div className="st-page ez-page ez-pact-page"><div className="ez-wrap">
 <div className="ez-grid">
  <div className="ez-left">
   <div className="ez-gallery">
    <div className="ez-thumbs" role="tablist" aria-label="Pact images">{imgs.map((src,n)=><button key={src} type="button" role="tab" aria-selected={n===i} aria-label={`Image ${n+1}`} className={n===i?'on':''} onClick={()=>setI(n)}><TarotArtwork src={src} alt="" width="600" height="600" loading="lazy"/></button>)}</div>
    <div className="ez-main">{<TarotArtwork src={imgs[i]} alt={`${p.title} - image ${i+1}`} width="600" height="600" loading="eager"/>}
     <button type="button" className="ez-arrow ez-prev" aria-label="Previous image" onClick={()=>go(-1)}>‹</button>
     <button type="button" className="ez-arrow ez-next" aria-label="Next image" onClick={()=>go(1)}>›</button>
    </div>
   </div>
   <div className="ez-dots" role="tablist" aria-label="Pact images">{imgs.map((src,n)=><button key={src} type="button" role="tab" aria-selected={n===i} aria-label={`Image ${n+1}`} className={n===i?'on':''} onClick={()=>setI(n)}/>)}</div>
   <section className="ez-seller"><h2>Meet your seller</h2><div className="ez-seller-row"><span className="ez-avatar" aria-hidden="true">PS</span><div><b>The Psychic Studio</b><small>Every pact is prepared by hand for you, never automated.</small></div><Link className="ez-pill" to="/contact">Contact the studio</Link></div></section>
   <section className="ez-more"><div className="ez-more-head"><h2>More from this shop</h2><Link to="/shop?section=pacts">Visit shop</Link></div><div className="ez-more-row">{more.map(x=><Link key={x.slug} to={`/pacts/${x.slug}`}><TarotArtwork src={x.images[0]} alt={x.title} width="200" height="200" loading="lazy"/><b>{money(x.slug)}</b><span>{x.title}</span></Link>)}</div></section>
  </div>
  <div className="ez-right">
   <h1 className="ez-title">{p.title}</h1>
   <p className="ez-price">{price===null?<b className="ez-sale">Price not set yet</b>:<><b className="ez-sale">{price}</b> <span>USD</span> <s className="ez-was">{was}</s> <em className="ez-off">({PACK_DISCOUNT_PERCENT}% off)</em></>}</p>
   <p className="ez-sub">Digital download. No shipping, nothing to wait for at the door.</p>
   <p className="ez-shop"><Link to="/shop?section=pacts">The Psychic Studio</Link></p>
   <p className="ez-check"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2"/></svg>Full refund if your PDF is not delivered within 72 hours</p>
   <section className="ez-buy" aria-label="Order this pact">{price===null?<span className="ez-add ez-order" aria-disabled="true">Not available to order yet</span>:<a className="ez-add ez-order" href={`/checkout/${p.slug}`}>Order this pact, {price}</a>}<p className="ez-note">Personal PDF by email within 24 hours (72 hours at most). Full refund if it is not delivered in 72 hours. Pay securely by card with Razorpay. Prices are in US dollars, and your bank may convert the charge to your own currency and show it as an international payment.</p></section>
   <details className="ez-acc" open={wide} onToggle={e=>{if(!(e.target as HTMLDetailsElement).open&&wide)setWide(false)}}><summary>Item details</summary>
    <h3>Highlights</h3><ul className="ez-hl"><li>Made by <b>The Psychic Studio</b>, by hand</li><li>Digital download: a personal PDF sent by email</li><li>Delivered within 24 hours, 72 hours at most</li><li>Full refund if it is not delivered in 72 hours</li></ul>
    <p>{p.description}</p>
    <h3>Good to know</h3><p>For spiritual and educational use only. No results are guaranteed. A pact is not a substitute for medical, legal or financial advice from a qualified professional.</p>
   </details>
   <details className="ez-acc"><summary>Delivery and return policies</summary><ul className="ez-pol"><li>Your PDF arrives by email within 24 hours, 72 hours at most.</li><li>Digital download: nothing is shipped.</li><li>If it is not delivered in 72 hours you get a full refund. See the <Link to="/refund-policy">refund policy</Link>.</li><li>Prices are in US dollars. Pay by card with Razorpay at checkout.</li></ul></details>
   <details className="ez-acc"><summary>FAQs</summary>
    <h3>How is the pact delivered?</h3><p>As a PDF by email, within 24 hours of your order, 72 hours at most. Nothing is shipped.</p>
    <h3>What if it does not arrive?</h3><p>Write to the studio with the email address you ordered with. If the PDF has not reached you within 72 hours, you get a full refund. Details are on the <Link to="/refund-policy">refund policy</Link>.</p>
    <h3>Does a pact guarantee an outcome?</h3><p>No. Pacts are offered for spiritual and educational use. No result is promised or guaranteed, and a pact does not replace advice from a qualified professional.</p>
    <h3>How do I order?</h3><p>Use the Order this pact button above. You fill in four short fields and pay by card; your PDF is emailed within 24 hours, 72 hours at most.</p>
   </details>
  </div>
 </div>
 <section className="ez-like"><h2>You may also like</h2><div className="ez-like-grid">{like.map(x=><Link key={x.slug} to={`/pacts/${x.slug}`}><TarotArtwork src={x.images[0]} alt={x.title} width="300" height="300" loading="lazy"/><small>Digital download</small><span>{x.title}</span><b>{money(x.slug)}{wasMoney(x.slug)&&<> <s>{wasMoney(x.slug)}</s> <i>({PACK_DISCOUNT_PERCENT}% off)</i></>}</b></Link>)}</div></section>
 </div></div></Layout>;
};
