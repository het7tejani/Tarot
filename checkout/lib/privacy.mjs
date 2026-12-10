export const PRIVATE_ROUTE=/^\/(?:checkout|orders|messages)(?:\/|$)/;
export const PRIVATE_API=/^\/api\/(?:checkout|orders-owner|chat)(?:\/|$)/;
export const TEST_ROUTE=/^\/(?:checkout-test|orders-test|checkout-preview|orders-preview)(?:\/|$)/;
// Private responses must not inherit public caching, referrers, indexing or analytics CSP.
// Gateway-domain allowances still require hosted Checkout validation before launch.
export const PRIVATE_CSP="default-src 'self'; script-src 'self' https://checkout.razorpay.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://cdn.razorpay.com https://checkout.razorpay.com; connect-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://lumberjack.razorpay.com; frame-src https://api.razorpay.com https://checkout.razorpay.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";
export function privateHeaders(response){
 const headers=new Headers(response.headers);
 headers.set('Cache-Control','no-store, private');headers.set('Pragma','no-cache');
 headers.set('X-Robots-Tag','noindex, nofollow, noarchive');headers.set('Referrer-Policy','no-referrer');
 headers.set('X-Content-Type-Options','nosniff');if(!headers.get('Content-Type')?.startsWith('application/pdf'))headers.set('Content-Security-Policy',PRIVATE_CSP);
 headers.delete('Content-Security-Policy-Report-Only');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
// Public pages carry the header set the site ran with on Vercel: enforced CSP (same allowlist as
// cf-deploy-assets/_headers), clickjacking denial, HSTS and no MIME sniffing. Applied in the Pages
// middleware because a Pages _headers file is not part of the build output and would also compete
// with the private checkout CSP. Private routes keep their own stricter set and are never touched.
export const PUBLIC_CSP="default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.clarity.ms https://scripts.clarity.ms; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://images.unsplash.com https://www.google-analytics.com https://www.googletagmanager.com; connect-src 'self' https://formsubmit.co https://www.google-analytics.com https://analytics.google.com https://stats.g.doubleclick.net https://www.googletagmanager.com https://www.clarity.ms https://*.clarity.ms https://api.github.com; font-src 'self' data:; frame-src https://www.googletagmanager.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://formsubmit.co; object-src 'none'; report-uri /api/csp-report";
const NULL_BODY_STATUS=new Set([101,204,205,304]);
export function publicHeaders(response){
 const headers=new Headers(response.headers);
 headers.set('X-Content-Type-Options','nosniff');
 headers.set('X-Frame-Options','DENY');
 headers.set('Referrer-Policy','strict-origin-when-cross-origin');
 headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 headers.set('Strict-Transport-Security','max-age=63072000; includeSubDomains');
 if((headers.get('Content-Type')||'').startsWith('text/html')&&!headers.has('Content-Security-Policy'))headers.set('Content-Security-Policy',PUBLIC_CSP);
 const body=NULL_BODY_STATUS.has(response.status)?null:response.body;
 return new Response(body,{status:response.status,statusText:response.statusText,headers});
}
