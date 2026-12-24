import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
for(const file of ['navbar-96.webp','navbar-192.webp','navbar-480.png'])if(!existsSync('dist/'+file))throw Error('Missing responsive logo asset: '+file);
const wrangler=process.env.WRANGLER_BIN||'wrangler';
const r=spawnSync(wrangler,['pages','functions','build','cf-functions','--outdir','dist/_worker.js','--compatibility-date','2026-11-13','--compatibility-flags','nodejs_compat'],{stdio:'inherit'});
if(r.status!==0)process.exit(r.status||1);
const STATIC_ASSET_PATHS=[
 '/assets/*','/blog-images/*','/pact-images/*','/reading-images/*','/perf-assets/*',
 '/brand/*','/banners/*','/fonts/*','/tarot/*',
 '/favicon.ico','/favicon-16.png','/favicon-32.png','/favicon-48.png','/apple-touch-icon-180.png',
 '/navbar-96.webp','/navbar-192.webp','/navbar-480.png','/hamsa.svg','/halloween-reading.webp',
 '/healthcheck.txt','/robots.txt','/sitemap.xml'
];
writeFileSync('dist/_routes.json',JSON.stringify({version:1,include:['/*'],exclude:STATIC_ASSET_PATHS}));
const worker=readFileSync('dist/_worker.js/index.js','utf8');
for(const required of ['api/checkout/catalog','manual-complete','orders-owner','webhook'])if(!worker.includes(required))throw Error('Missing checkout route: '+required);
const sitemap=readFileSync('dist/sitemap.xml','utf8');if((sitemap.match(/<loc>/g)||[]).length<380)throw Error('Incomplete sitemap');
if(!existsSync('dist/orders.html'))throw Error('Missing owner shell');
console.log('Release artifact includes checkout worker, full privacy boundary and public sitemap.');
