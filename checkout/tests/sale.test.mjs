import {test} from 'node:test';import assert from 'node:assert/strict';
import {SALE,saleActive,priceCents,saleInfo,salePriceRange} from '../lib/sale.mjs';
import {priceFor} from '../lib/pricing.mjs';
const DURING=Date.parse('2026-12-10T00:00:00Z'),AFTER=Date.parse('2026-12-26T00:00:00Z'),BEFORE=Date.parse('2026-12-01T00:00:00Z');
test('sale is off after it ends, and the list price is charged then',()=>{
 for(const at of [AFTER]){
  assert.equal(saleActive(at),false);
  for(const p of [5,9,15])assert.deepEqual(saleInfo(p,at),{cents:p*100,compareAtCents:null,percent:null});
  assert.equal(priceFor({price:15},'USD',{},at).amount_minor,1500);
  assert.equal(salePriceRange(at),null);
 }
});
test('sale prices are the confirmed tiers and the charged amount equals them',()=>{
 const want={5:{cents:500,compareAtCents:1900,percent:73.7},9:{cents:900,compareAtCents:3300,percent:72.7},15:{cents:1000,compareAtCents:3700,percent:73}};
 for(const [k,v] of Object.entries(want)){
  assert.deepEqual(saleInfo(Number(k),DURING),v);
  assert.deepEqual(priceFor({price:Number(k)},'USD',{},DURING),{amount_minor:v.cents,currency:'USD'});
  assert.equal(priceCents(Number(k),DURING),v.cents);
 }
 assert.deepEqual(salePriceRange(DURING),{min:500,max:1000});
});
test('the compare-at price is always higher than the charged price and the end date is a value',()=>{
 assert.equal(typeof SALE.endsAt,'string');
 assert.ok(Date.parse(SALE.endsAt)>Date.parse('2026-12-01T00:00:00Z'));
 for(const t of Object.values(SALE.tiers))assert.ok(t.compareAt>t.price);
 assert.equal(saleInfo(7,DURING).compareAtCents,null,'an unlisted tier is not on sale');
 assert.equal(priceCents(7,DURING),700);
});
