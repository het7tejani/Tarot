import React,{useEffect,useMemo,useState} from 'react';
import { Link } from 'react-router-dom';
import { Layout } from './Layout';
import { TarotArtwork } from '../components/TarotArtwork';
import { ETSY_LISTINGS } from '../data/etsyListings';
import { SHOP_CATEGORIES } from '../data/shopCategories';
import { SALE, saleInfo, saleRange, usd, pct } from '../data/salePrice';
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
 useEffect(()=>{setFavs(readFavs());setNow(Date.now())},[]);
 const at=now||Date.now();
 const onSale=ETSY_LISTINGS.filter(r=>saleInfo(r.price,at).percent);
 const toggle=(slug:string)=>{const cur=readFavs();const next=cur.includes(slug)?cur.filter(x=>x!==slug):[...cur,slug];try{localStorage.setItem(KEY,JSON.stringify(next))}catch{}setFavs(next)};
 const list=useMemo(()=>{const t=q.trim().toLowerCase();let l=ETSY_LISTINGS.filter(r=>(cat==='All'||(cat==='On sale'?!!saleInfo(r.price,at).percent:catOf(r.slug)===cat))&&(!t||(r.title+' '+r.focus).toLowerCase().includes(t)));if(sort==='low')l=[...l].sort((a,b)=>a.price-b.price);if(sort==='high')l=[...l].sort((a,b)=>b.price-a.price);return l},[q,sort,cat,at]);
 const pageCount=Math.max(1,Math.ceil(list.length/PAGE_SIZE));const current=Math.min(page,pageCount);const shown=list.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE);
 const goPage=(next:number)=>{setPage(next);document.getElementById('es-items')?.scrollIntoView({behavior:'smooth',block:'start'})};
 const cats=[{name:'All',n:ETSY_LISTINGS.length},...(onSale.length?[{name:'On sale',n:onSale.length}]:[]),...SHOP_CATEGORIES.map(c=>({name:c.name,n:c.slugs.length}))];
 const saleEnd=SALE?.endsAt?new Date(SALE.endsAt).toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'}):'';
 return <Layout><div className="st-page es-page">
 <div className="es-banner" role="img" aria-label="Christmas readings at The Psychic Studio"><svg className="es-snow" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="#fff" opacity=".8"><circle cx="80" cy="40" r="3"/><circle cx="190" cy="120" r="2"/><circle cx="310" cy="60" r="3.5"/><circle cx="430" cy="150" r="2"/><circle cx="560" cy="30" r="2.5"/><circle cx="700" cy="110" r="3"/><circle cx="820" cy="55" r="2"/><circle cx="930" cy="150" r="3"/><circle cx="1050" cy="45" r="2.500"/><circle cx="1140" cy="120" r="2"/><circle cx="640" cy="180" r="2"/><circle cx="250" cy="190" r="3"/></g><g fill="#e8c35a"><path d="M980 30l6 14 14 6-14 6-6 14-6-14-14-6 14-6z"/><path d="M120 150l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/><path d="M520 90l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/></g><g><path d="M1010 0v70" stroke="#e8c35a" strokeWidth="2"/><circle cx="1010" cy="90" r="22" fill="#b3262e"/><rect x="1002" y="64" width="16" height="8" rx="2" fill="#e8c35a"/><path d="M940 0v40" stroke="#e8c35a" strokeWidth="2"/><circle cx="940" cy="58" r="16" fill="#2f6b3a"/><rect x="934" y="38" width="12" height="7" rx="2" fill="#e8c35a"/></g></svg><div className="es-banner-text"><span className="es-kicker">Christmas readings</span><strong>A reading for the season ahead</strong>{SALE?<span className="es-deal">{(r=>r?(r.min===r.max?`Every reading ${usd(r.min)}`: `Every reading ${usd(r.min)} to ${usd(r.max)}`):'Sale prices')(saleRange(at))}{saleEnd?` until ${saleEnd}`:''}</span>:<span>Written by hand, emailed as a PDF within 24 hours</span>}</div></div>
 <div className="es-wrap"><div className="es-head"><span className="es-avatar" aria-hidden="true">PS</span><div><h1>The Psychic Studio</h1><p>Personal tarot and psychic readings, written by hand and delivered as a PDF by email.</p></div></div>
 <div className="es-toprow"><nav className="es-tabs" aria-label="Shop sections"><a href="#es-items" className="on" onClick={go('es-items')}>Items</a><a href="#es-about" onClick={go('es-about')}>About</a><a href="#es-policies" onClick={go('es-policies')}>Shop policies</a></nav><label className="es-search"><span className="sr-only">Search all items</span><input type="search" value={q} onChange={e=>{setQ(e.target.value);setPage(1)}} placeholder={`Search all ${ETSY_LISTINGS.length} items`}/></label></div>
 <div className="es-layout"><aside className="es-side"><ul>{cats.map(c=><li key={c.name}><button type="button" className={cat===c.name?'on':''} onClick={()=>{setCat(c.name);setPage(1)}}><span>{c.name}</span><span>{c.n}</span></button></li>)}</ul><Link className="es-contact" to="/contact">Contact shop owner</Link></aside>
 <div className="es-content"><div id="es-items" className="es-itemhead"><h2>{cat==='All'?'All items':cat}</h2><label className="es-sort">Sort: <select value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}}><option value="featured">Featured</option><option value="low">Lowest price</option><option value="high">Highest price</option></select></label></div>
 {list.length===0?<p className="es-empty">No readings match. <button type="button" onClick={()=>{setQ('');setCat('All');setPage(1)}}>Clear filters</button></p>:
 <div className="es-grid">{shown.map(r=>{const p=saleInfo(r.price,at);return <div key={r.id} className="es-card"><Link to={`/readings/${r.slug}`} target="_blank" rel="noopener noreferrer" onClick={()=>trackStudioEvent('shop_listing_open',{link_url:`/readings/${r.slug}`,page_path:window.location.pathname,reading_slug:r.slug,reading_title:r.title,source_page:'shop'})}><div className="es-img"><TarotArtwork src={r.img} alt={r.title} loading="lazy" width="400" height="400" sizes="(max-width: 560px) 46vw, (max-width: 900px) 30vw, 22vw"/></div><span className="es-title">{r.title}</span><b className={p.percent?'sale':''}>{usd(p.cents)}{p.compareAtCents&&<> <s>{usd(p.compareAtCents)}</s> <i>({pct(p.percent!)})</i></>}</b><small className="es-badge"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0l-4-4m4 4l4-4M5 20h14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>Digital download</small></Link><button type="button" className={favs.includes(r.slug)?'es-heart on':'es-heart'} aria-pressed={favs.includes(r.slug)} aria-label={favs.includes(r.slug)?'Remove from favourites':'Add to favourites'} onClick={()=>toggle(r.slug)}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2 0 3.6 1.1 4.6 2.6h2C14 6.1 15.6 5 17.6 5c3.4 0 5.5 3.4 4 6.8C19.5 16.4 12 21 12 21z" fill="currentColor" stroke="currentColor" strokeWidth="1.6"/></svg></button></div>})}</div>}
 {pageCount>1&&<nav className="es-pager" aria-label="Shop pagination"><button type="button" className="es-arrow" aria-label="Previous page" disabled={current===1} onClick={()=>goPage(current-1)}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>{pageItems(current,pageCount).map((p,i)=>typeof p==='number'?<button key={p} type="button" className={p===current?'on':''} aria-current={p===current?'page':undefined} aria-label={`Page ${p}`} onClick={()=>goPage(p)}>{p}</button>:<span key={String(p)+i} className="es-gap" aria-hidden="true">…</span>)}<button type="button" className="es-arrow" aria-label="Next page" disabled={current===pageCount} onClick={()=>goPage(current+1)}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button></nav>}
 <section id="es-about" className="es-about"><h2>About The Psychic Studio</h2><p>Every reading is prepared by hand for your question, never automated. You choose a topic, order securely by card, and your personal PDF is emailed to you within 24 hours (72 hours at most).</p><p>Readings are for reflection and entertainment. They are not a prediction of events and not a substitute for medical, legal, financial or mental health advice.</p></section>
 <section id="es-policies" className="es-about"><h2>Shop policies</h2><ul><li>Digital downloads only. Nothing is shipped.</li><li>PDF by email within 24 hours, 72 hours at most.</li><li>Full refund if your PDF is not delivered within 72 hours. See the <Link to="/refund-policy">refund policy</Link>.</li><li>Prices are in US dollars. You pay by card through Razorpay.</li></ul></section>
 </div></div>
 <p className="es-legal">For entertainment and personal reflection only. No reading can promise a future outcome or replace medical, legal, financial or mental health advice.</p></div></div></Layout>;
};
