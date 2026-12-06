const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { randomInt, randomUUID } = require('node:crypto');
const { getConfig } = require('../lib/runtime-config.cjs');

async function request(method, data) {
  const proxyKey = process.env.ANALYTICS_PROXY_SECRET;
  if (!proxyKey) throw new Error('Proxy key missing');
  return fetch(getConfig().backend + '/api/landing', {
    method,
    headers: { 'X-CF-Proxy-Key': proxyKey, 'Content-Type': 'application/json' },
    body: data && JSON.stringify(data),
    signal: AbortSignal.timeout(1200),
  });
}

let cachedMode = '1';
let modeExpires = 0;
let refreshPending;
const pageCache = new Map();
function refreshMode() {
  if (!refreshPending) refreshPending = (async () => {
    try {
      const response = await request('GET');
      if (!response.ok) throw new Error('Mode unavailable');
      const { mode } = await response.json();
      if (!['1', '2', 'ab'].includes(mode)) throw new Error('Invalid mode');
      cachedMode = mode;
    } catch { /* Retain the last known public version during a backend outage. */ }
    modeExpires = Date.now() + 10000;
    return cachedMode;
  })().finally(() => { refreshPending = undefined; });
  return refreshPending;
}
async function activeMode() {
  if (Date.now() < modeExpires) return cachedMode;
  // Refresh in the request lifecycle so serverless freezing cannot cancel it.
  return refreshMode();
}
function pageHTML(variant) {
  if (!pageCache.has(variant)) pageCache.set(variant,
    readFileSync(join(__dirname, '../lib/pages', `webinar-${variant}.html`), 'utf8'));
  return pageCache.get(variant);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET' || req.method === 'HEAD') {
    const host=String(req.headers.host||'').toLowerCase();
    const allowed=new Set(['cryptofork.net','www.cryptofork.net','cryptofork.club','www.cryptofork.club']);
    const isPublicHost = allowed.has(host);
    const searchParams = new URL(req.url, 'https://localhost').searchParams;
    const hasUtm = [...searchParams.keys()].some(key => /^utm_.+/i.test(key));
    const useDefaultWebinar = isPublicHost && !hasUtm;
    const mode = useDefaultWebinar ? '1' : await activeMode();
    const variant = mode === 'ab' ? randomInt(1, 3) : Number(mode);
    const bucket = mode === 'ab' ? 'ab' : 'fixed';
    // Each response has a distinct load ID; never share personalized correlation markup via CDN.
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Landing-Variant', String(variant));
    const html = pageHTML(variant).replace('data-bucket="fixed"', `data-bucket="${bucket}"`);
    const target = process.env.WEBINAR_TELEGRAM_URL;
    if (target && !/^https:\/\/t\.me\/[A-Za-z0-9_+/-]+$/.test(target)) return res.status(503).send('Invalid WEBINAR_TELEGRAM_URL');
    let output = html.replaceAll('https://t.me/cryptofork_webinar', target || 'https://t.me/your_webinar');
    if (useDefaultWebinar) output = output.replace(/(<body\b[^>]*\bdata-variant=")2"/i, (_, prefix) => prefix + '1"');
    const load=randomUUID();
    const clean=v=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,'').slice(0,160):'';
    // Values are sent to the collector, never interpolated into page HTML.
    let received='failed';
    if(isPublicHost&&process.env.ANALYTICS_PROXY_SECRET){
      try{
        const campaign={};
        for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_placement'])campaign[k]=clean(searchParams.get(k));
        let referrer='';try{referrer=new URL(req.headers.referer).hostname}catch{}
        let city=clean(req.headers['x-vercel-ip-city']);try{city=decodeURIComponent(city)}catch{}
        const payload={id:randomUUID(),load,event:'server_request',origin:'https://'+host,path:'/',variant:String(variant),campaign,referrer,
          geo:{country:clean(req.headers['x-vercel-ip-country']),region:clean(req.headers['x-vercel-ip-country-region']),city:city.slice(0,160)},
          user_agent:String(req.headers['user-agent']||'').replace(/[\x00-\x1f\x7f]/g,'').slice(0,512),proxy_version:'audit-3',
          request_method:req.method,sec_fetch_dest:clean(req.headers['sec-fetch-dest']),sec_fetch_mode:clean(req.headers['sec-fetch-mode'])};
        const response=await fetch(getConfig().backend+'/api/traffic',{method:'POST',headers:{'Content-Type':'application/json','X-CF-Proxy-Key':process.env.ANALYTICS_PROXY_SECRET},body:JSON.stringify(payload),signal:AbortSignal.timeout(800)});
        if(response.ok)received='recorded';
      }catch{ /* Logging failure must not block the public page. */ }
    }
    res.setHeader('X-CF-Traffic-Log',received);
    res.setHeader('X-CF-Telemetry-Version','audit-3');
    output=output.replace('</head>','<meta name="cf-load-id" content="'+load+'"><script defer src="/traffic-notices.js?v=audit-3"></script></head>');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return req.method === 'HEAD' ? res.status(200).end() : res.status(200).send(output);
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') {
    return res.status(403).end();
  }
  const { variant, event, bucket } = req.body || {};
  if (![1, 2].includes(variant) || !['view', 'click'].includes(event) || !['fixed', 'ab'].includes(bucket)) return res.status(400).end();
  try {
    const response = await request('POST', { variant, event, bucket });
    return res.status(response.ok ? 204 : 502).end();
  } catch {
    return res.status(503).end();
  }
};
