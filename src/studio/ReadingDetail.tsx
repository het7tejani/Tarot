import { SoulmateReadingGuide } from '../components/SearchGuidance';
import React,{useEffect,useState} from 'react';
import { Link, useParams } from 'react-router-dom';
import { Layout } from './Layout';
import { SEOHead } from '../components/SEOHead';
import { TarotArtwork } from '../components/TarotArtwork';
import { ETSY_LISTINGS } from '../data/etsyListings';
import { saleInfo, usd, pct } from '../data/salePrice';
import './reading-etsy.css';
import {ReadingGallery} from '../components/ReadingGallery';
import { trackStudioEvent } from '../analytics';
export const ReadingDetail: React.FC = () => {
 const {slug}=useParams();const [wide,setWide]=useState(false);useEffect(()=>{setWide(window.innerWidth>900)},[]);const [design,setDesign]=useState('a');useEffect(()=>{const d=new URLSearchParams(window.location.search).get('design');if(d==='a'||d==='b'||d==='c')setDesign(d)},[]);const r=ETSY_LISTINGS.find(x=>x.slug===slug);
 if(!r)return <Layout><div className="st-page wrap"><h1>Reading not found</h1><Link to="/shop">Explore all readings</Link></div></Layout>;
 const idx=ETSY_LISTINGS.findIndex(x=>x.slug===slug);const more=[1,2,3,4].map(n=>ETSY_LISTINGS[(idx+n)%ETSY_LISTINGS.length]);const like=[5,6,7,8,9,10].map(n=>ETSY_LISTINGS[(idx+n)%ETSY_LISTINGS.length]);
 const inquiry=`mailto:contact.thepsychicstudio@gmail.com?subject=${encodeURIComponent('Reading inquiry: '+r.title)}`;
 const isSoulmate=r.slug==='soulmate-and-future-relationship';
 const serviceSchema={'@context':'https://schema.org','@type':'Service',name:r.title,serviceType:'Personal tarot and psychic reading',description:r.intro,provider:{'@type':'Organization',name:'The Psychic Studio',url:'https://thepsychicstudio.com'},url:`https://thepsychicstudio.com/readings/${r.slug}`};
 const soulmateFaqSchema={'@context':'https://schema.org','@type':'FAQPage',mainEntity:[{'@type':'Question',name:'What can a soulmate reading help with?',acceptedAnswer:{'@type':'Answer',text:'It can help you reflect on relationship patterns, boundaries and the question you want to bring. It cannot verify who your soulmate is or guarantee a future outcome.'}},{'@type':'Question',name:'Is the free tarot draw the same as a personal soulmate reading?',acceptedAnswer:{'@type':'Answer',text:'No. The free tarot draw is a general reflection tool. A personal soulmate reading is written for your question after you inquire with the studio.'}},{'@type':'Question',name:'Can a soulmate reading tell me whether someone will return?',acceptedAnswer:{'@type':'Answer',text:"It cannot promise another person's actions or feelings. It can help you frame your own choices, boundaries and next step."}}]};
 return <Layout seo={false}><SEOHead title={isSoulmate ? 'Soulmate and Future Relationship Reading | The Psychic Studio' : `${r.title}: Personal Tarot Reading | The Psychic Studio`} description={isSoulmate ? 'A soulmate and future relationship reading for reflection on patterns, boundaries and next steps. See what it covers, what it cannot confirm, and how to ask.' : `${r.intro} Email the studio to ask about this reading.`} canonicalUrl={`https://thepsychicstudio.com/readings/${r.slug}`} ogImage={r.img.startsWith('http')?r.img:`https://thepsychicstudio.com${r.img}`} schema={isSoulmate?[serviceSchema,soulmateFaqSchema]:serviceSchema}/>
 <div className="st-page ez-page ez-reading-page"><div className="ez-wrap">
 <nav className="ez-crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><Link to="/shop">Shop</Link><span>›</span><Link to="/shop">Personal readings</Link><span>›</span><span aria-current="page">{r.title}</span></nav>
 <div className="ez-grid">
  <div className="ez-left">
   <ReadingGallery r={r}/>
   <section className="ez-reviews"><h2>Reviews for this item</h2><p>No reviews yet. Reviews will appear here once buyers leave them.</p></section>
   <section className="ez-seller"><h2>Meet your seller</h2><div className="ez-seller-row"><span className="ez-avatar" aria-hidden="true">PS</span><div><b>The Psychic Studio</b><small>Every reading is prepared by hand for your question, never automated.</small></div><Link className="ez-pill" to="/contact">Contact the studio</Link></div></section>
   <section className="ez-more"><div className="ez-more-head"><h2>More from this shop</h2><Link to="/shop">Visit shop</Link></div><div className="ez-more-row">{more.map(x=><Link key={x.slug} to={`/readings/${x.slug}`}><TarotArtwork src={x.img} alt={x.title} width="200" height="200" loading="lazy"/><b>${x.price}</b><span>{x.title}</span></Link>)}</div></section>
  </div>
  <div className="ez-right">
   <h1 className="ez-title">{r.title}</h1>
   <p className="ez-price">{(()=>{const q=saleInfo(r.price);return <><b className={q.percent?"ez-sale":""}>{usd(q.cents)}</b> <span>USD</span>{q.compareAtCents&&<s className="ez-was">{usd(q.compareAtCents)}</s>}{q.percent&&<em className="ez-off">({pct(q.percent!)})</em>}</>})()}</p>
   <p className="ez-sub">Digital download. No shipping, nothing to wait for at the door.</p>
   <p className="ez-shop"><Link to="/shop">The Psychic Studio</Link></p>
   <p className="ez-check"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2"/></svg>Full refund if your PDF is not delivered within 72 hours</p>
   <section className="ez-buy" aria-label="Order this reading"><a className="ez-add ez-order" href={`/checkout/${r.slug}`}>Order this reading, {usd(saleInfo(r.price).cents)}</a><p className="ez-note">Personal PDF by email within 24 hours (72 hours at most). Full refund if it is not delivered in 72 hours. Pay securely by card with Razorpay.</p></section><a className="ez-stk" href={`/checkout/${r.slug}`}>Order this reading, {usd(saleInfo(r.price).cents)}</a>
   <details className="ez-acc" open={wide} onToggle={e=>{if(!(e.target as HTMLDetailsElement).open&&wide)setWide(false)}}><summary>Item details</summary>
    <h3>Highlights</h3><ul className="ez-hl"><li>Made by <b>The Psychic Studio</b>, by hand</li><li>Digital download: a personal PDF sent by email</li><li>Delivered within 24 hours, 72 hours at most</li><li>Reading focus: {r.focus}</li></ul>
    <p>{r.intro}</p><p>{r.description} It centers on {r.focus}: a reflective conversation starter built around your own question, not a prediction of events or of what another person feels.</p>
    <h3>What you get</h3><ul>{r.benefits.map(b=><li key={b}>{b}</li>)}</ul>
   </details>
   <details className="ez-acc"><summary>Delivery and return policies</summary><ul className="ez-pol"><li>Your PDF arrives by email within 24 hours, 72 hours at most.</li><li>Digital download: nothing is shipped.</li><li>If it is not delivered in 72 hours you get a full refund. See the <Link to="/refund-policy">refund policy</Link>.</li><li>Prices are in US dollars. You pay by card through Razorpay.</li></ul></details>
   <details className="ez-acc"><summary>FAQs</summary>
    <h3>What should I bring?</h3><p>You do not need a perfect question. Start with what is on your mind about {r.focus}:</p><ul>{r.questions.map(q=><li key={q}>{q}</li>)}</ul><p>Open questions give you more room to reflect. Instead of asking for a guaranteed outcome, ask what you can notice or what you could approach differently.</p>
    <h3>How do I prepare?</h3><ol><li>Choose one main question and note why it matters to you now.</li><li>Separate what you know from what you are assuming.</li><li>Share only what you are comfortable sharing. Do not send passwords, payment-card details or private records about other people.</li></ol>
    <h3>Who may it suit?</h3><p>It may suit you if you want space to think about {r.focus} or consider a question from a different angle. It is for reflection, not certainty about future events or another person's thoughts.</p>
    <h3>Good to know</h3><p>Readings are for reflection and entertainment. They are not a prediction of events or of what another person feels, and not a substitute for medical, legal or financial advice from a qualified professional.</p>
   </details>
  </div>
 </div>
 <section className="ez-like"><h2>You may also like</h2><div className="ez-like-grid">{like.map(x=><Link key={x.slug} to={`/readings/${x.slug}`}><TarotArtwork src={x.img} alt={x.title} width="300" height="300" loading="lazy"/><small>Digital download</small><span>{x.title}</span><b>${x.price}</b></Link>)}</div></section>
 {r.slug === 'soulmate-and-future-relationship' && <SoulmateReadingGuide />}
 </div></div></Layout>;
};
