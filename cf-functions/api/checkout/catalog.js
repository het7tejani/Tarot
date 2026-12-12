import {checkoutConfig} from '../../../checkout/lib/config.mjs';
import {listProducts,quoteFor} from '../../../checkout/lib/products.mjs';
import {json,safeError} from '../../../checkout/lib/http.mjs';
// Read-only price list for the checkout page. Display only: create-order recomputes the amount from the product slug.
export function onRequestGet({request,env}){
 try{
  const {mode}=checkoutConfig(env,{allowPaused:true});
  const url=new URL(request.url);const slug=url.searchParams.get('slug');
  const list=slug?listProducts().filter(p=>p.slug===slug):listProducts();
  return json({mode,defaultCurrency:'USD',currencies:['USD'],products:list.map(p=>({slug:p.slug,title:p.title,kind:p.kind,prices:{USD:quoteFor(p,'USD',env).amount_minor}}))});
 }catch(error){return safeError(error)}
}
