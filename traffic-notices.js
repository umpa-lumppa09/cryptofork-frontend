(() => {
 'use strict';
 if(window.__cfTrafficNotices || !crypto.randomUUID)return;
 window.__cfTrafficNotices=true;
 // Identifiers exist only in memory for this document load. No cookies or browser storage.
 const load=crypto.randomUUID(), sent=new Set();
 const query=new URLSearchParams(location.search);
 const campaign={};
 for(const name of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']){
  const value=query.get(name);if(value)campaign[name]=value.replace(/[\x00-\x1f\x7f]/g,'').slice(0,160);
 }
 let referrer='';try{referrer=new URL(document.referrer).hostname}catch{}
 function variant(){return document.body.dataset.variant|| (document.querySelector('.published-story')?'2':document.querySelector('#landing-cta')?'1':'portal')}
 function report(event){
  if(sent.has(event))return;sent.add(event);
  const payload=JSON.stringify({id:crypto.randomUUID(),load,event,path:location.pathname,variant:variant(),campaign,referrer});
  async function send(retry){
   try{const r=await fetch('/api/traffic',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:payload,keepalive:true});if(!r.ok)throw Error();}
   catch{if(retry)setTimeout(()=>send(false),3000)}
  }
  send(true);
 }
 report('view');
 let active=0,previous=Date.now();
 const timer=setInterval(()=>{const now=Date.now();if(document.visibilityState==='visible')active+=Math.min(now-previous,1100);previous=now;if(active>=20000){clearInterval(timer);report('active')}},1000);
 document.addEventListener('click',e=>{
  if(!(e.target instanceof Element))return;
  if(e.target.closest('#landing-cta,.header-action,.intro-action .button,.reading-card .button,#webinar a'))report('cta');
  const expand=e.target.closest('[data-article-toggle]');if(expand?.getAttribute('aria-expanded')==='false')report('expand');
  if(e.target.closest('.zero-header,.sidebar-promo,[data-novex-referral]'))report('novex');
 },true);
})();
