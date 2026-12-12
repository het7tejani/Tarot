import React from 'react';
import {CUSTOM_CARD_PACKS} from '../data/customCardPacks';
export const TarotArtwork:React.FC<React.ImgHTMLAttributes<HTMLImageElement>&{src:string}>=({src,style,sizes:sizesProp,...props})=>{
 const blog=src.match(/\/blog-images\/([^/]+)\.webp/)?.[1];
 const readingNum=src.match(/\/reading-images\/(.+)-([1-5])\.webp/)?.[0];
 const reading=src.match(/\/reading-images\/([^/]+)\.webp/)?.[1];
 const pact=src.match(/\/pact-images\/([^/]+-[1-5])\.webp/)?.[1];
 const slug=src.match(/\/tarot\/([^/.]+)/)?.[1];
 const custom=slug&&CUSTOM_CARD_PACKS[slug];
 const base=blog?`/blog-images/${blog}`:reading?`/reading-images/${reading}`:pact?`/pact-images/${pact}`:custom?`/tarot-optimized/${slug}`:slug==='card_back'?'/tarot-optimized/card_back':null;
 const portrait=!!custom||slug==='card_back';
 const numbered=!!src.match(/\/(reading|pact)-images\/.+-[1-5]\.webp$/);
 const srcSet=numbered?`${base}-240.webp 240w, ${base}-400.webp 400w, ${base}-800.webp 800w, ${base}-1200.webp 1200w${pact?'':`, ${base}-1600.webp 1600w, ${base}.webp 4096w`}`:base?(reading?(sizesProp?`${base}-240.webp 240w, ${base}-400.webp 400w`:`${base}-240.webp 240w, ${base}-400.webp 400w, ${base}.webp 600w`):portrait?`${base}-240.webp 240w, ${base}-400.webp 400w, ${base}-560.webp 560w, ${base}-800.webp 800w, ${base}.webp 1600w`:`${base}-400.webp 400w, ${base}-800.webp 800w, ${base}.webp 1600w`):undefined;
 return <img decoding="async" {...props} src={base?base+'.webp':src} srcSet={srcSet} sizes={sizesProp||(blog?'(max-width: 720px) calc(100vw - 44px), 800px':reading?'(max-width: 700px) calc(100vw - 44px), (max-width: 1100px) 45vw, 360px':portrait?'(max-width: 700px) 220px, 280px':undefined)} style={{...(portrait?{aspectRatio:'600 / 900',objectFit:'cover'}:{}),...style,...(blog==='5712829'?{objectPosition:'center 70%'}:{})}} />;
};
