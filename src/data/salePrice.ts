// @ts-ignore plain JS module shared with the checkout server
import {SALE as S, saleInfo as si, salePriceRange as sr} from '../../checkout/lib/sale.mjs';
export type Tier={compareAt:number;price:number};
export const SALE:{label:string;endsAt:string|null;tiers:Record<string,Tier>}|null=S;
export const saleInfo=(price:number,at:number=Date.now()):{cents:number;compareAtCents:number|null;percent:number|null}=>si(price,at);
export const saleRange=(at:number=Date.now()):{min:number;max:number}|null=>sr(at);
export const usd=(cents:number)=>'$'+(cents%100===0?String(cents/100):(cents/100).toFixed(2));
export const pct=(p:number)=>Number.isInteger(p)?`${p}%`:`${p.toFixed(1)}%`;
