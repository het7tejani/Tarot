import {checkoutConfig} from '../../../checkout/lib/config.mjs';
import {listProducts,quoteFor,resolveProduct} from '../../../checkout/lib/products.mjs';
import {json,safeError} from '../../../checkout/lib/http.mjs';
// Read-only price list for the checkout page. Display only: create-order recomputes the amount from the product slug.
// A slug the shop cannot price comes back with no product and a reason, so the page can refuse in words.
export function onRequestGet({request,env}){
 try{
  const {mode}=checkoutConfig(env,{allowPaused:true});
  const url=new URL(request.url);const slug=url.searchParams.get('slug');
  if(slug){
   const {product,reason}=resolveProduct(slug);
   if(!product)return json({mode,defaultCurrency:'USD',currencies:['USD'],products:[],reason:reason||'unknown_product'});
   return json({mode,defaultCurrency:'USD',currencies:['USD'],products:[{slug:product.slug,title:product.title,kind:product.kind,prices:{USD:quoteFor(product,'USD',env).amount_minor}}]});
  }
  const list=listProducts();
  return json({mode,defaultCurrency:'USD',currencies:['USD'],products:list.map(p=>({slug:p.slug,title:p.title,kind:p.kind,prices:{USD:quoteFor(p,'USD',env).amount_minor}}))});
 }catch(error){return safeError(error)}
}
