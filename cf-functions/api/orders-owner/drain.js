import {checkoutConfig} from '../../../checkout/lib/config.mjs';
import {requireOwner} from '../../../checkout/lib/owner.mjs';
import {drainOutbox} from '../../../checkout/lib/outbox-drain.mjs';
import {json,sameOrigin,safeError} from '../../../checkout/lib/http.mjs';
// Owner-triggered retry for queued order emails. Safe to press repeatedly: each row is leased once.
export async function onRequestPost({request,env}){try{checkoutConfig(env,{allowPaused:true});sameOrigin(request);requireOwner(request,env);const result=await drainOutbox(env,{limit:10});return json(result);}catch(e){return safeError(e);}}
