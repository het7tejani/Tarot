import React,{useEffect,useMemo,useState} from 'react';
import { Link } from 'react-router-dom';
import { Layout } from './Layout';
import { TarotArtwork } from '../components/TarotArtwork';
import { ETSY_LISTINGS } from '../data/etsyListings';
import { PACTS, packPrice, packCompareAt, PACK_DISCOUNT_PERCENT } from '../data/pacts';
import { SHOP_CATEGORIES } from '../data/shopCategories';
import { SALE, saleInfo, saleRange, usd } from '../data/salePrice';
import { trackStudioEvent } from '../analytics';
import './shop-etsy.css';
const KEY='ps_favs';
const PAGE_SIZE=16;
const pageItems=(page:number,count:number):(number|string)[]=>{
 if(count<=7)return Array.from({length:count},(_,i)=>i+1);
 const out:(number|string)[]=[1];
 const start=Math.max(2,Math.min(page-1,count-3)),end=Math.min(count-1,Math.max(page+1,4));
 if(start>2)out.push('gap-start');
 for(let i=start;i<=end;i++)out.push(i);
 if(end<count-1)out.push('gap-end');
 out.push(count);
 return out;
};
const readFavs=():string[]=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v:[]}catch{return[]}};
const go=(id:string)=>(e:React.MouseEvent)=>{e.preventDefault();document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'})};
const catOf=(slug:string)=>SHOP_CATEGORIES.find(c=>c.slugs.includes(slug))?.name||'';
export const Shop: React.FC = () => {
 const [q,setQ]=useState(''),[sort,setSort]=useState('featured'),[cat,setCat]=useState('All'),[page,setPage]=useState(1),[favs,setFavs]=useState<string[]>([]),[now,setNow]=useState(0);
 useEffect(()=>{setFavs(readFavs());setNow(Date.now());const sec=new URLSearchParams(window.location.search).get('section');if(sec==='pacts')setCat('Pacts')},[]);
 const at=now||Date.now();
 const onSale=ETSY_LISTINGS.filter(r=>saleInfo(r.price,at).percent);
 const isPacts=cat==='Pacts';
 const pactSearch=q.trim().toLowerCase();
 const pactList=PACTS.filter(p=>!pactSearch||(p.title+' '+p.description).toLowerCase().includes(pactSearch));
 const toggle=(slug:string)=>{const cur=readFavs();const next=cur.includes(slug)?cur.filter(x=>x!==slug):[...cur,slug];try{localStorage.setItem(KEY,JSON.stringify(next))}catch{}setFavs(next)};
 const list=useMemo(()=>{const t=q.trim().toLowerCase();let l=ETSY_LISTINGS.filter(r=>(cat==='All'||(cat==='On sale'?!!saleInfo(r.price,at).percent:catOf(r.slug)===cat))&&(!t||(r.title+' '+r.focus).toLowerCase().includes(t)));if(sort==='low')l=[...l].sort((a,b)=>a.price-b.price);if(sort==='high')l=[...l].sort((a,b)=>b.price-a.price);return l},[q,sort,cat,at]);
 const entries=useMemo(()=>{const rows:({kind:'pact';p:(typeof PACTS)[number]}|{kind:'reading';r:(typeof ETSY_LISTINGS)[number]})[]=[];if(isPacts||cat==='All')for(const p of pactList)rows.push({kind:'pact',p});if(!isPacts)for(const r of list)rows.push({kind:'reading',r});return rows;},[isPacts,pactList,list,cat]);
 const pageCount=Math.max(1,Math.ceil(entries.length/PAGE_SIZE));const current=Math.min(page,pageCount);const shown=entries.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE);
 const goPage=(next:number)=>{setPage(next);document.getElementById('es-items')?.scrollIntoView({behavior:'smooth',block:'start'})};
 const cats=[{name:'All',n:ETSY_LISTINGS.length+PACTS.length},{name:'Pacts',n:PACTS.length},...(onSale.length?[{name:'On sale',n:onSale.length}]:[]),...SHOP_CATEGORIES.map(c=>({name:c.name,n:c.slugs.length}))];
 const saleEnd=SALE?.endsAt?new Date(SALE.endsAt).toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'}):'';
 const offerText=(r=>r?(r.min===r.max?`Every reading ${usd(r.min)}`:`Every reading ${usd(r.min)} to ${usd(r.max)}`):'Written by hand, emailed as a PDF within 24 hours')(saleRange(at));
 const offerLine=saleEnd?`${offerText} until ${saleEnd}`:offerText;
 return <Layout><div className="st-page es-page">
 <div className="es-banner" role="img" aria-label={`Christmas readings at The Psychic Studio: ${offerLine}`}><div className="es-banner-inner"><span className="es-kicker">Christmas readings</span><strong>A reading for the season ahead</strong><span className="es-rule" aria-hidden="true"></span><span className="es-deal">{offerLine}</span></div></div>
 <div className="es-wrap"><div className="es-head"><img className="es-mark" src="/navbar-96.webp" srcSet="/navbar-96.webp 96w, /navbar-192.webp 192w" sizes="76px" width="76" height="76" alt="" aria-hidden="true" decoding="async" /><div><h1>The Psychic Studio</h1><p>Personal tarot and psychic readings, written by hand and delivered as a PDF by email.</p></div></div>
 <div className="es-toprow"><nav className="es-tabs" aria-label="Shop sections"><a href="#es-items" className="on" onClick={go('es-items')}>Items</a><a href="#es-about" onClick={go('es-about')}>About</a><a href="#es-policies" onClick={go('es-policies')}>Shop policies</a></nav><label className="es-search"><span className="sr-only">Search all items</span><input type="search" value={q} onChange={e=>{setQ(e.target.value);setPage(1)}} placeholder={`Search all ${ETSY_LISTINGS.length+PACTS.length} items`}/></label></div>
 <div className="es-layout"><aside className="es-side"><ul>{cats.map(c=><li key={c.name}><button type="button" className={cat===c.name?'on':''} onClick={()=>{setCat(c.name);setPage(1)}}><span>{c.name}</span><span>{c.n}</span></button></li>)}</ul><Link className="es-contact" to="/contact">Contact shop owner</Link></aside>
 <div className="es-content"><div id="es-items" className="es-itemhead"><h2>{cat==='All'?'All items':cat}</h2><label className="es-sort">Sort: <select value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}}><option value="featured">Featured</option><option value="low">Lowest price</option><option value="high">Highest price</option></select></label></div>
 {((isPacts?pactList:list).length===0)?<p className="es-empty">No items match. <button type="button" onClick={()=>{setQ('');setCat('All');setPage(1)}}>Clear filters</button></p>:<>
 <div className="es-grid">{shown.map(e=>e.kind==='pact'?<div key={'p'+e.p.slug} className="es-card"><Link to={`/pacts/${e.p.slug}`} target="_blank" rel="noopener noreferrer"><div className="es-img"><TarotArtwork src={e.p.images[0]} alt={e.p.title} loading="lazy" width="400" height="400" sizes="(max-width: 560px) 46vw, (max-width: 900px) 30vw, 22vw"/></div><span className="es-title">{e.p.title}</span><b className="sale">{usd(packPrice(e.p.slug)*100)} <s>{usd(packCompareAt(e.p.slug)*100)}</s> <i>({PACK_DISCOUNT_PERCENT}% off)</i></b></Link></div>:<div key={e.r.id} className="es-card"><Link to={`/readings/${e.r.slug}`} target="_blank" rel="noopener noreferrer" onClick={()=>trackStudioEvent('shop_listing_open',{link_url:`/readings/${e.r.slug}`,page_path:window.location.pathname,reading_slug:e.r.slug,reading_title:e.r.title,source_page:'shop'})}><div className="es-img"><TarotArtwork src={(e.r.images&&e.r.images[0])||e.r.img} alt={e.r.title} loading="lazy" width="400" height="400" sizes="(max-width: 560px) 46vw, (max-width: 900px) 30vw, 22vw"/></div><span className="es-title">{e.r.title}</span><b className={saleInfo(e.r.price,at).percent?'sale':''}>{usd(saleInfo(e.r.price,at).cents)}{saleInfo(e.r.price,at).compareAtCents&&<> <s>{usd(saleInfo(e.r.price,at).compareAtCents!)}</s> <i>({Math.round(saleInfo(e.r.price,at).percent!)}% off)</i></>}</b></Link><button type="button" className={favs.includes(e.r.slug)?'es-heart on':'es-heart'} aria-pressed={favs.includes(e.r.slug)} aria-label={favs.includes(e.r.slug)?'Remove from favourites':'Add to favourites'} onClick={()=>toggle(e.r.slug)}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2 0 3.6 1.1 4.6 2.6h2C14 6.1 15.6 5 17.6 5c3.4 0 5.5 3.4 4 6.8C19.5 16.4 12 21 12 21z" fill="currentColor" stroke="currentColor" strokeWidth="1.6"/></svg></button></div>)}</div>
 {pageCount>1&&<div className="es-pagerwrap"><nav className="es-pager" aria-label="Shop pagination"><button type="button" className="es-arrow" aria-label="Previous page" disabled={current===1} onClick={()=>goPage(current-1)}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>{pageItems(current,pageCount).map((p,i)=>typeof p==='number'?<button key={p} type="button" className={p===current?'on':''} aria-current={p===current?'page':undefined} aria-label={`Page ${p}`} onClick={()=>goPage(p)}>{p}</button>:<span key={String(p)+i} className="es-gap" aria-hidden="true">…</span>)}<button type="button" className="es-arrow" aria-label="Next page" disabled={current===pageCount} onClick={()=>goPage(current+1)}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button></nav></div>}
 <section className="es-totals" aria-label="All shop sections and totals"><h2>All sections</h2><p className="es-totals-line">{cats.map(c=>c.name+" "+c.n).join(" · ")}</p><p className="es-totals-all"><b>{ETSY_LISTINGS.length+PACTS.length}</b> items in total: {PACTS.length} pacts and {ETSY_LISTINGS.length} personal readings.</p></section></>}
 <section id="es-about" className="es-about"><h2>About The Psychic Studio</h2><p>Every reading is prepared by hand for your question, never automated. You choose a topic, order securely by card, and your personal PDF is emailed to you within 24 hours (72 hours at most).</p><p>Readings are for reflection and entertainment. They are not a prediction of events and not a substitute for medical, legal, financial or mental health advice.</p></section>
 <section id="es-policies" className="es-policies">
<div className="es-polrow"><div><h2>Shop policies</h2><p className="es-pollast">Last updated on 26 November 2026</p></div><div className="es-polbody"><p>Every reading is prepared by hand for your question and delivered as a personal PDF by email. Digital only: nothing is shipped.</p></div></div>
<div className="es-polrow"><div><h3>Accepted payment methods</h3></div><div className="es-polbody"><div className="es-cards"><svg viewBox="0 0 48 16" width="46" height="15" role="img" aria-label="Visa"><rect width="48" height="16" rx="3" fill="#1a1f71"/><text x="24" y="11.4" textAnchor="middle" fontFamily="Arial,Helvetica,sans-serif" fontSize="9" fontWeight="700" fontStyle="italic" fill="#fff">VISA</text></svg><svg viewBox="0 0 48 30" width="44" height="28" role="img" aria-label="Mastercard"><rect x=".75" y=".75" width="46.5" height="28.5" rx="4" fill="#fff" stroke="#e3e0d8"/><circle cx="19" cy="15" r="8" fill="#eb001b"/><circle cx="29" cy="15" r="8" fill="#f79e1b" fillOpacity=".9"/></svg></div><p>Pay by card in US dollars through Razorpay. Your bank may convert the charge to your own currency and show it as an international payment.</p></div></div>
<div className="es-polrow"><div><h3>Returns &amp; exchanges</h3></div><div className="es-polbody"><p>Each reading is made for you, so it cannot be returned or exchanged after delivery. If your PDF is not delivered within 72 hours of payment, you get a full refund. Details are on the <Link to="/refund-policy">refund policy</Link>.</p></div></div>
<div className="es-polrow"><div><h3>Delivery</h3></div><div className="es-polbody"><p>Your PDF is emailed to the address you give at checkout, usually within 24 hours and no later than 72 hours after payment. Check your spam folder if it has not arrived, then write to us and we will resend it.</p></div></div>
<div className="es-polrow"><div><h3>Privacy</h3></div><div className="es-polbody"><p>We use your email address to deliver your reading and to answer questions about your order. See the <Link to="/privacy-policy">privacy policy</Link>.</p></div></div>
</section>
 </div></div>
 <p className="es-legal">For entertainment and personal reflection only. No reading can promise a future outcome or replace medical, legal, financial or mental health advice.</p></div></div></Layout>;
};
