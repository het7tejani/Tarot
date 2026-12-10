// Single source for a store-wide sale. The checkout server (priceFor) and every page read this
// same file, so the struck-through price on a card and the Razorpay amount cannot disagree.
// endsAt is an ISO timestamp (UTC). null means no end date. SALE=null means no sale at all.
// tiers is keyed by the reading's list price in whole US dollars.
export const SALE={
 label:'Christmas sale',
 endsAt:'2026-12-25T18:29:59Z',
 tiers:{5:{compareAt:1900,price:500},9:{compareAt:3300,price:900},15:{compareAt:3700,price:1000}}
};
export function saleActive(at=Date.now()){
 if(!SALE||!SALE.tiers)return false;
 if(SALE.endsAt&&!(at<Date.parse(SALE.endsAt)))return false;
 return Object.values(SALE.tiers).some(t=>t&&Number.isSafeInteger(t.price)&&t.price>0&&Number.isSafeInteger(t.compareAt)&&t.compareAt>t.price);
}
// listPrice is whole US dollars. Returns the charged amount in cents.
export function priceCents(listPrice,at=Date.now()){
 const base=listPrice*100;
 const t=SALE&&SALE.tiers&&SALE.tiers[String(listPrice)];
 if(saleActive(at)&&t&&Number.isSafeInteger(t.price)&&t.price>0&&t.compareAt>t.price)return t.price;
 return base;
}
// Percent off, rounded to one decimal place (for example 73.7).
export function percentOff(price,compareAt){return Math.round((1-price/compareAt)*1000)/10}
export function saleInfo(listPrice,at=Date.now()){
 const cents=priceCents(listPrice,at);
 const t=SALE&&SALE.tiers&&SALE.tiers[String(listPrice)];
 const on=saleActive(at)&&!!t&&t.compareAt>t.price;
 return {cents,compareAtCents:on?t.compareAt:null,percent:on?percentOff(cents,t.compareAt):null};
}
export function salePriceRange(at=Date.now()){
 if(!saleActive(at))return null;
 const v=Object.values(SALE.tiers).filter(t=>t&&t.price>0&&t.compareAt>t.price).map(t=>t.price);
 return v.length?{min:Math.min(...v),max:Math.max(...v)}:null;
}
