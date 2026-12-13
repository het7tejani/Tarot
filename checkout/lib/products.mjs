// One place that answers "what is this product and what do we charge for it".
// Readings carry a list price and the Christmas sale maps it to today's price.
// Pacts carry their final price in PACK_PRICES, so the sale must never apply to them twice,
// and the compare-at number must never reach the gateway.
import {ETSY_LISTINGS} from '../../src/data/etsyListings.ts';
import {PACT_LISTINGS,PACK_PRICES,SHOW_PHYSICAL_PACTS} from '../../src/data/pacts.ts';
import {priceFor} from './pricing.mjs';
import {CheckoutError} from './payment.mjs';

// The single reader of a pact's price: the same table the listing page renders. No fallback.
export function pactAmount(slug){
  const value=PACK_PRICES[slug];
  return Number.isInteger(value)&&value>0?value:null;
}

function pactVisible(pact){
  return !!pact&&(SHOW_PHYSICAL_PACTS||pact.kind==='digital');
}

export function findProduct(slug){
  if(!slug)return null;
  const reading=ETSY_LISTINGS.find(p=>p.slug===slug);
  if(reading)return {kind:'reading',slug:reading.slug,title:reading.title,listPrice:reading.price};
  const pact=PACT_LISTINGS.find(p=>p.slug===slug);
  if(!pactVisible(pact))return null;
  const amount=pactAmount(pact.slug);
  if(!amount)return null;
  return {kind:'pact',slug:pact.slug,title:pact.title,amount};
}

// Why a slug cannot be sold, so the checkout page can refuse in words instead of guessing a price.
// price_not_set means the product exists but nobody has given it a price: never fall back to another product's.
export function resolveProduct(slug){
  const product=findProduct(slug);
  if(product)return {product};
  const pact=PACT_LISTINGS.find(p=>p.slug===slug);
  if(pact&&pactVisible(pact)&&!pactAmount(pact.slug))return {reason:'price_not_set'};
  return {reason:'unknown_product'};
}

export function listProducts(){
  const readings=ETSY_LISTINGS.map(p=>({kind:'reading',slug:p.slug,title:p.title,listPrice:p.price}));
  const pacts=PACT_LISTINGS.filter(pactVisible)
    .map(p=>({kind:'pact',slug:p.slug,title:p.title,amount:pactAmount(p.slug)}))
    .filter(p=>p.amount);
  return [...readings,...pacts];
}

export function quoteFor(product,currency,env,at=Date.now()){
  if(!product)throw new CheckoutError('unknown_product');
  if(product.kind==='pact'){
    // The amount is PACK_PRICES in whole dollars, already the discounted price.
    if(currency!=='USD')throw new CheckoutError('invalid_input');
    if(!Number.isInteger(product.amount)||product.amount<1||product.amount>1000)throw new CheckoutError('invalid_input');
    return {amount_minor:product.amount*100,currency:'USD'};
  }
  return priceFor({price:product.listPrice},currency,env,at);
}
