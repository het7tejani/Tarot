import React,{useEffect,useState} from 'react';
import {TarotArtwork} from './TarotArtwork';
import {READING_DETAIL_IMAGES} from '../data/readingDetailImages';
type R={slug:string;title:string;img:string;focus:string;benefits:string[];price:number;images?:string[]};
const KEY='ps_favs';
const readFavs=():string[]=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return []}};
// Gallery: the reading image first, then info slides built from this reading's real details.
export function ReadingGallery({r}:{r:R}){
 const photos=(r.images&&r.images.length?r.images:[r.img]).map((src,n)=>({k:`photo${n}`,label:`Photo ${n+1}`,src}));
 const labels=['What you get','How it works','Delivery'];
 const details=(READING_DETAIL_IMAGES[r.slug]||[]).map((src,n)=>({k:`detail${n}`,label:labels[n]||`Detail ${n+1}`,src}));
 const slides=details.length
  ? [...photos,...details]
  : [...photos,
     {k:'get',label:'What you get',lines:r.benefits.slice(0,3)},
     {k:'how',label:'How it works',lines:['Tell us your name, email and question','Pay securely by card','We write your PDF by hand and email it']},
     {k:'deliver',label:'Delivery',lines:['PDF by email','Within 24 hours','Full refund after 72 hours']},
    ];
 const [i,setI]=useState(0),[fav,setFav]=useState(false);
 useEffect(()=>{setFav(readFavs().includes(r.slug));setI(0)},[r.slug]);
 const toggle=()=>{const f=readFavs();const n=f.includes(r.slug)?f.filter(x=>x!==r.slug):[...f,r.slug];try{localStorage.setItem(KEY,JSON.stringify(n))}catch{};setFav(n.includes(r.slug))};
 const share=()=>{const u=window.location.href;if((navigator as any).share)(navigator as any).share({title:r.title,url:u}).catch(()=>{});else navigator.clipboard?.writeText(u)};const [x0,setX0]=useState<number|null>(null);
 const go=(d:number)=>setI(v=>(v+d+slides.length)%slides.length);
 const slide=(s:any,big:boolean)=>s.src?<TarotArtwork src={s.src} alt={big?`${r.title}${s.label?' - '+s.label:''}`:''} width="600" height="600" loading={big?'eager':'lazy'} {...(big?{fetchPriority:'high'}:{})}/>:<div className={`ez-slide ez-slide-${s.k}`}><b>{s.label}</b>{big&&<ul>{s.lines.map((l:string)=><li key={l}>{l}</li>)}</ul>}</div>;
 return <div className="ez-gallery">
  <div className="ez-thumbs" role="tablist" aria-label="Reading images">{slides.map((s,n)=><button key={s.k} type="button" role="tab" aria-selected={n===i} aria-label={s.label} className={n===i?'on':''} onClick={()=>setI(n)}>{slide(s,false)}</button>)}</div>
  <div className="ez-main" onTouchStart={e=>setX0(e.touches[0].clientX)} onTouchEnd={e=>{if(x0!==null){const d=e.changedTouches[0].clientX-x0;if(Math.abs(d)>40)go(d<0?1:-1)}setX0(null)}}>{slide(slides[i],true)}
   <button type="button" className="ez-heart" aria-pressed={fav} aria-label={fav?'Remove from favourites':'Add to favourites'} onClick={toggle}><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 20.5S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 6-8.5 11.5-8.5 11.5z" fill={fav?'#c0392b':'none'} stroke={fav?'#c0392b':'currentColor'} strokeWidth="2" strokeLinejoin="round"/></svg></button>
   <button type="button" className="ez-share" aria-label="Share" onClick={share}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8 11l8-5M8 13l8 5" stroke="currentColor" strokeWidth="2"/></svg></button>
   <button type="button" className="ez-arrow ez-prev" aria-label="Previous image" onClick={()=>go(-1)}>‹</button>
   <button type="button" className="ez-arrow ez-next" aria-label="Next image" onClick={()=>go(1)}>›</button>
  </div>
  <div className="ez-dots" aria-hidden="true">{slides.map((s,n)=><i key={s.k} className={n===i?'on':''}/>)}</div></div>;
}
