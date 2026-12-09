import {CheckoutError} from './payment.mjs';
import {domesticPrice} from './domestic-pricing.mjs';
export const CURRENCIES=['USD','INR'];
// Default only. The buyer can switch with the toggle. cf-ipcountry is set by Cloudflare, never by the page.
export function defaultCurrency(request,allowed=CURRENCIES){
 const wanted=request.headers.get('cf-ipcountry')==='IN'?'INR':'USD';
 return allowed.includes(wanted)?wanted:allowed[0];
}
// The server owns every amount. USD is the site's list price in cents, INR is the approved fixed tier.
export function priceFor(product,currency,env){
 if(!product||!CURRENCIES.includes(currency))throw new CheckoutError('invalid_input');
 if(currency==='INR')return domesticPrice(product,env);
 if(!Number.isInteger(product.price)||product.price<1||product.price>1000)throw new CheckoutError('invalid_input');
 return {amount_minor:product.price*100,currency:'USD'};
}
export function allPrices(product,env,allowed=CURRENCIES){
 const prices={};
 for(const currency of allowed){try{prices[currency]=priceFor(product,currency,env).amount_minor}catch{}}
 return prices;
}
