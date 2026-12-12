import React,{useState} from 'react';
import { Link, useParams } from 'react-router-dom';
import { Layout } from './Layout';
import { SEOHead } from '../components/SEOHead';
import { TarotArtwork } from '../components/TarotArtwork';
import { PACTS, findPact, PACT_PRICE_USD } from '../data/pacts';
import { usd } from '../data/salePrice';
import './reading-etsy.css';
export const PactDetail: React.FC = () => {
 const {slug}=useParams();const p=findPact(slug);
 if(!p)return <Layout><div className="st-page wrap"><h1>Pact not found</h1><Link to="/shop">Explore the shop</Link></div></Layout>;
 const [i,setI]=useState(0);
 const go=(d:number)=>setI(v=>(v+d+p.images.length)%p.images.length);
 const price=usd(PACT_PRICE_USD*100);
 const inquiry=`mailto:contact.thepsychicstudio@gmail.com?subject=${encodeURIComponent('Pact inquiry: '+p.title)}`;
 const idx=PACTS.findIndex(x=>x.slug===p.slug);const more=[1,2,3,4].map(n=>PACTS[(idx+n)%PACTS.length]);
 const serviceSchema={'@context':'https://schema.org','@type':'Product',name:p.title,description:p.description,image:`https://thepsychicstudio.com${p.images[0]}`,brand:{'@type':'Organization',name:'The Psychic Studio'},offers:{'@type':'Offer',price:PACT_PRICE_USD,priceCurrency:'USD',availability:'https://schema.org/InStock'}};
 return <Layout seo={false}><SEOHead title={`${p.title} | The Psychic Studio`} description={p.description.slice(0,180)} canonicalUrl={`https://thepsychicstudio.com/pacts/${p.slug}`} ogImage={`https://thepsychicstudio.com${p.images[0]}`} schema={serviceSchema}/>
 <div className="st-page ez-page"><div className="ez-wrap">
 <nav className="ez-crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><Link to="/shop">Shop</Link><span>›</span><Link to="/shop?section=pacts">Pacts</Link><span>›</span><span aria-current="page">{p.title}</span></nav>
 <div className="ez-grid">
  <div className="ez-left">
   <div className="ez-gallery">
    <div className="ez-thumbs" role="tablist" aria-label="Pact images">{p.images.map((src,n)=><button key={src} type="button" role="tab" aria-selected={n===i} aria-label={`Image ${n+1}`} className={n===i?'on':''} onClick={()=>setI(n)}><TarotArtwork src={src} alt="" width="600" height="600" loading="lazy"/></button>)}</div>
    <div className="ez-main">{<TarotArtwork src={p.images[i]} alt={`${p.title} - image ${i+1}`} width="600" height="600" loading="eager"/>}
     <button type="button" className="ez-arrow ez-prev" aria-label="Previous image" onClick={()=>go(-1)}>‹</button>
     <button type="button" className="ez-arrow ez-next" aria-label="Next image" onClick={()=>go(1)}>›</button>
    </div>
   </div>
  </div>
  <div className="ez-right">
   <h1 className="ez-title">{p.title}</h1>
   <p className="ez-price"><b>{price}</b> <span>USD</span></p>
   <p className="ez-sub">Digital download. No shipping, nothing to wait for at the door.</p>
   <p className="ez-shop"><Link to="/shop">The Psychic Studio</Link></p>
   <p className="ez-check"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2"/></svg>Full refund if your PDF is not delivered within 72 hours</p>
   <section className="ez-buy" aria-label="Order this pact"><a className="ez-add ez-order" href={inquiry}>Enquire about this pact, {price}</a><p className="ez-note">Personal PDF by email within 24 hours (72 hours at most). Full refund if it is not delivered in 72 hours.</p></section>
  </div>
 </div>
 <section className="ez-details-band" aria-label="Pact details">
  <h2>About this pact</h2>
  <div className="ez-details-grid">
   <details className="ez-acc" open><summary>What it is</summary><p>{p.description}</p></details>
   <details className="ez-acc" open><summary>Delivery</summary><ul className="ez-pol"><li>Your PDF arrives by email within 24 hours, 72 hours at most.</li><li>Digital download: nothing is shipped.</li><li>If it is not delivered in 72 hours you get a full refund. See the <Link to="/refund-policy">refund policy</Link>.</li><li>Prices are in US dollars.</li></ul></details>
   <details className="ez-acc" open><summary>Good to know</summary><p>For spiritual and educational use only. No results are guaranteed. Pacts are not a substitute for medical, legal or financial advice from a qualified professional.</p></details>
  </div>
 </section>
 <section className="ez-like"><h2>More pacts</h2><div className="ez-like-grid">{more.map(x=><Link key={x.slug} to={`/pacts/${x.slug}`}><TarotArtwork src={x.images[0]} alt={x.title} width="300" height="300" loading="lazy"/><small>Digital download</small><span>{x.title}</span><b>{price}</b></Link>)}</div></section>
 </div></div></Layout>;
};
