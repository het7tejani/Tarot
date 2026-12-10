import {CheckoutError} from './payment.mjs';
import {priceCents} from './sale.mjs';
export const CURRENCIES=['USD'];
// The site sells in US dollars only. Razorpay's card checkout can show international cardholders their home-currency amount.
export function defaultCurrency(){return 'USD'}
// The server owns every amount: the site's USD list price in cents. The browser never sends one.
export function priceFor(product,currency,_env,at=Date.now()){
 if(!product||currency!=='USD')throw new CheckoutError('invalid_input');
 if(!Number.isInteger(product.price)||product.price<1||product.price>1000)throw new CheckoutError('invalid_input');
 return {amount_minor:priceCents(product.price,at),currency:'USD'};
}
export function allPrices(product){return {USD:priceFor(product,'USD').amount_minor}}
