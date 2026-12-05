'use strict';
const {getConfig}=require('../lib/runtime-config.cjs');
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).end();
 const allowed=new Set(['https://cryptofork.net','https://www.cryptofork.net','https://cryptofork.club','https://www.cryptofork.club']);
 const origin=req.headers.origin;
 if(!allowed.has(origin))return res.status(403).json({error:'origin_denied'});
 if((req.headers['content-type']||'').split(';')[0]!=='application/json')return res.status(415).end();
 try{
  const key=process.env.ANALYTICS_PROXY_SECRET;if(!key)return res.status(503).json({error:'proxy_not_configured'});
  let body=req.body;if(typeof body==='string')body=JSON.parse(body);
  if(!body||typeof body!=='object'||Array.isArray(body))return res.status(400).end();
  const clean=value=>typeof value==='string'?value.replace(/[\x00-\x1f\x7f]/g,'').slice(0,160):'';
  const campaign={};for(const name of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_placement']){
   if(body.campaign?.[name])campaign[name]=clean(body.campaign[name]);
  }
  let city=clean(req.headers['x-vercel-ip-city']);try{city=decodeURIComponent(city)}catch{}
  const geo={country:clean(req.headers['x-vercel-ip-country']),region:clean(req.headers['x-vercel-ip-country-region']),city:city.slice(0,160)};
  const payload=JSON.stringify({id:body.id,load:body.load,event:body.event,path:body.path,origin,variant:clean(body.variant),campaign,referrer:clean(body.referrer),geo,user_agent:typeof req.headers['user-agent']==='string'?req.headers['user-agent'].replace(/[\x00-\x1f\x7f]/g,'').slice(0,512):'',proxy_version:'audit-3',diagnostics:body.diagnostics,health:body.health});
  if(Buffer.byteLength(payload)>4096)return res.status(413).end();
  const upstream=await fetch(getConfig().backend+'/api/traffic',{method:'POST',headers:{'Content-Type':'application/json','X-CF-Proxy-Key':key},body:payload,signal:AbortSignal.timeout(10000)});
  return res.status(upstream.ok?204:upstream.status).end();
 }catch{return res.status(503).end()}
};
