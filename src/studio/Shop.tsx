import React,{useEffect,useMemo,useState} from 'react';
import { Link } from 'react-router-dom';
import { Layout } from './Layout';
import { TarotArtwork } from '../components/TarotArtwork';
import { ETSY_LISTINGS } from '../data/etsyListings';
import { trackStudioEvent } from '../analytics';
import './shop-etsy.css';
const KEY='ps_favs';
const readFavs=():string[]=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v:[]}catch{return[]}};
export const Shop: React.FC = () => {
 const [tab,setTab]=useState<'items'|'about'>('items'),[q,setQ]=useState(''),[sort,setSort]=useState('featured'),[favs,setFavs]=useState<string[]>([]);
 useEffect(()=>{setFavs(readFavs())},[]);
 const toggle=(slug:string)=>{const cur=readFavs();const next=cur.includes(slug)?cur.filter(x=>x!==slug):[...cur,slug];try{localStorage.setItem(KEY,JSON.stringify(next))}catch{}setFavs(next)};
 const list=useMemo(()=>{const t=q.trim().toLowerCase();let l=ETSY_LISTINGS.filter(r=>!t||(r.title+' '+r.focus).toLowerCase().includes(t));if(sort==='low')l=[...l].sort((a,b)=>a.price-b.price);if(sort==='high')l=[...l].sort((a,b)=>b.price-a.price);return l},[q,sort]);
 return <Layout>
 <div className="st-page es-page"><div className="es-banner" aria-hidden="true"/>
 <div className="es-wrap"><div className="es-head"><span className="es-avatar" aria-hidden="true">PS</span><div><h1>The Psychic Studio</h1><p>Personal tarot and psychic readings, written by hand and delivered as a PDF by email.</p><p className="es-meta">{ETSY_LISTINGS.length} readings · Digital downloads · Full refund if late</p></div></div>
 <div className="es-tabs" role="tablist"><button role="tab" aria-selected={tab==='items'} className={tab==='items'?'on':''} onClick={()=>setTab('items')}>Items <span>{ETSY_LISTINGS.length}</span></button><button role="tab" aria-selected={tab==='about'} className={tab==='about'?'on':''} onClick={()=>setTab('about')}>About</button></div>
 {tab==='items'?<>
  <div className="es-tools"><label className="es-search"><span className="sr-only">Search items</span><input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search all items"/></label><label className="es-sort">Sort by <select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></label></div>
  {list.length===0?<p className="es-empty">No readings match "{q}". <button type="button" onClick={()=>setQ('')}>Clear search</button></p>:
  <div className="es-grid">{list.map(r=><div key={r.id} className="es-card"><Link to={`/readings/${r.slug}`} onClick={()=>trackStudioEvent('shop_listing_open',{link_url:`/readings/${r.slug}`,page_path:window.location.pathname,reading_slug:r.slug,reading_title:r.title,source_page:'shop'})}><div className="es-img"><TarotArtwork src={r.img} alt={r.title} loading="lazy" width="400" height="400" sizes="(max-width: 560px) 46vw, (max-width: 900px) 30vw, 22vw"/></div><span className="es-title">{r.title}</span><small>Digital download</small><b>${r.price} <i>USD</i></b></Link><button type="button" className={favs.includes(r.slug)?'es-heart on':'es-heart'} aria-pressed={favs.includes(r.slug)} aria-label={favs.includes(r.slug)?'Remove from favourites':'Add to favourites'} onClick={()=>toggle(r.slug)}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2 0 3.6 1.1 4.6 2.6h2C14 6.1 15.6 5 17.6 5c3.4 0 5.5 3.400 4 6.8C19.5 16.4 12 21 12 21z" fill="currentColor" stroke="currentColor" strokeWidth="1.6"/></svg></button></div>)}</div>}
 </>:<section className="es-about"><h2>About The Psychic Studio</h2><p>Every reading is prepared by hand for your question, never automated. You choose a topic, order securely by card, and your personal PDF is emailed to you within 24 hours (72 hours at most).</p><ul><li>Digital downloads only. Nothing is shipped.</li><li>Full refund if your PDF is not delivered within 72 hours. See the <Link to="/refund-policy">refund policy</Link>.</li><li>Prices are in US dollars. You pay by card through Razorpay.</li></ul><p>Readings are for reflection and entertainment. They are not a prediction of events and not a substitute for medical, legal, financial or mental health advice.</p><Link className="es-btn" to="/contact">Contact the studio</Link></section>}
 <p className="es-legal">For entertainment and personal reflection only. No reading can promise a future outcome or replace medical, legal, financial or mental health advice.</p></div></div></Layout>;
};
