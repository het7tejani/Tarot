import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findProduct,quoteFor,resolveProduct,listProducts} from '../lib/products.mjs';
import {PACK_PRICES,PACT_LISTINGS,packPrice,packCompareAt} from '../../src/data/pacts.ts';
import {onRequestGet as catalogRoute} from '../../cf-functions/api/checkout/catalog.js';

const env={CHECKOUT_ENABLED:'test',RAZORPAY_KEY_ID:'rzp_test_fixture',RAZORPAY_KEY_SECRET:'fixture',RAZORPAY_WEBHOOK_SECRET:'fixture',ORDER_DB:{}};
const FLAGSHIP='pact-with-the-72-demons-of-the-ars-goetia';

test('every visible pact is sold at the price its listing shows',()=>{
 for(const pact of PACT_LISTINGS.filter(p=>p.kind==='digital')){
  const shown=packPrice(pact.slug);
  assert.ok(Number.isInteger(shown),pact.slug+' has no listing price');
  const product=findProduct(pact.slug);
  assert.ok(product,pact.slug+' is not sellable');
  assert.equal(product.kind,'pact');
  assert.equal(quoteFor(product,'USD',env).amount_minor,shown*100,pact.slug+' checkout amount differs from its listing price');
 }
});

test('the 72 Demons pact is $500 on the listing and 50000 minor units at the gateway',()=>{
 assert.equal(packPrice(FLAGSHIP),500);
 assert.equal(packCompareAt(FLAGSHIP),1852);
 const quote=quoteFor(findProduct(FLAGSHIP),'USD',env);
 assert.deepEqual(quote,{amount_minor:50000,currency:'USD'});
});

test('a pact with no configured price has no listing price and is refused, never sold at another price',()=>{
 const saved=PACK_PRICES[FLAGSHIP];
 delete PACK_PRICES[FLAGSHIP];
 try{
  assert.equal(packPrice(FLAGSHIP),null);
  assert.equal(packCompareAt(FLAGSHIP),null);
  assert.equal(findProduct(FLAGSHIP),null);
  assert.deepEqual(resolveProduct(FLAGSHIP),{reason:'price_not_set'});
  assert.ok(!listProducts().some(p=>p.slug===FLAGSHIP));
 }finally{PACK_PRICES[FLAGSHIP]=saved}
 assert.equal(packPrice(FLAGSHIP),500);
});

test('the hidden physical packs are not sellable and not listed',()=>{
 assert.deepEqual(resolveProduct('mammon-wealth-talisman'),{reason:'unknown_product'});
 assert.equal(findProduct('mammon-wealth-talisman'),null);
 assert.ok(!listProducts().some(p=>p.slug==='mammon-wealth-talisman'));
});

test('a reading keeps its own price, untouched by pact pricing',()=>{
 const product=findProduct('ancestral-patterns-and-family-karma');
 assert.equal(product.kind,'reading');
 // Pinned to explicit dates: inside the Christmas sale the reading sells at its sale tier, after it at its list price.
 assert.deepEqual(quoteFor(product,'USD',env,Date.parse('2026-12-13T12:00:00Z')),{amount_minor:1000,currency:'USD'});
 assert.deepEqual(quoteFor(product,'USD',env,Date.parse('2027-01-05T12:00:00Z')),{amount_minor:1500,currency:'USD'});
});

test('catalog answers a priced slug with that slug only',async()=>{
 const r=await catalogRoute({request:new Request('https://example.test/api/checkout/catalog?slug='+FLAGSHIP),env}),j=await r.json();
 assert.equal(r.status,200);assert.equal(j.products.length,1);
 assert.equal(j.products[0].slug,FLAGSHIP);assert.equal(j.products[0].kind,'pact');assert.equal(j.products[0].prices.USD,50000);
 assert.equal(j.reason,undefined);
});

test('catalog names the reason when a slug cannot be priced, so the page can refuse in words',async()=>{
 const saved=PACK_PRICES[FLAGSHIP];
 delete PACK_PRICES[FLAGSHIP];
 try{
  const r=await catalogRoute({request:new Request('https://example.test/api/checkout/catalog?slug='+FLAGSHIP),env}),j=await r.json();
  assert.equal(r.status,200);assert.deepEqual(j.products,[]);assert.equal(j.reason,'price_not_set');
 }finally{PACK_PRICES[FLAGSHIP]=saved}
 const r2=await catalogRoute({request:new Request('https://example.test/api/checkout/catalog?slug=no-such-product'),env}),j2=await r2.json();
 assert.deepEqual(j2.products,[]);assert.equal(j2.reason,'unknown_product');
});
