import {checkoutConfig} from '../../../checkout/lib/config.mjs';
import {ETSY_LISTINGS} from '../../../src/data/etsyListings.ts';
import {allPrices,defaultCurrency} from '../../../checkout/lib/pricing.mjs';
import {json,safeError} from '../../../checkout/lib/http.mjs';
// Read-only price list for the checkout page. Display only: create-order recomputes the amount from reading id and currency.
export function onRequestGet({request,env}){
 try{
  const {currencies,mode}=checkoutConfig(env,{allowPaused:true});
  const url=new URL(request.url);const slug=url.searchParams.get('slug');
  const list=slug?ETSY_LISTINGS.filter(p=>p.slug===slug):ETSY_LISTINGS;
  const available=currencies.filter(c=>list.every(p=>allPrices(p,env,[c])[c]));
  return json({mode,defaultCurrency:defaultCurrency(request,available.length?available:currencies),currencies:available,products:list.map(p=>({slug:p.slug,title:p.title,prices:allPrices(p,env,available)}))});
 }catch(error){return safeError(error)}
}
