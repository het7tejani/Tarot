import React from 'react';
// One primary action per reading. The checkout page picks USD or INR by country and offers a toggle.
export function OrderEntry({slug,price}:{slug:string;price:number}){
 return <section className="st-order-panel" aria-label="Order this reading"><a className="st-order-btn" href={`/checkout/${slug}`}>Order this reading, ${price} <span aria-hidden="true">→</span></a><p>Personal PDF by email within 24 hours (72 hours at most). Full refund if it is not delivered in 72 hours. Pay securely with Razorpay. Prices in USD or INR at checkout.</p><a className="st-order-sticky" href={`/checkout/${slug}`}>Order this reading, ${price}</a></section>;
}
