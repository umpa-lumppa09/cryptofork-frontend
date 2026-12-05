(() => {
 'use strict';
 if(window.__cfTrafficAudit || !crypto.randomUUID)return;
 window.__cfTrafficAudit=true;window.__cfTrafficNotices=true;
 // Identifiers exist only in memory for this document load. No cookies or browser storage.
 const supplied=document.querySelector('meta[name="cf-load-id"]')?.content;
 const load=/^[0-9a-f-]{36}$/i.test(supplied||'')?supplied:crypto.randomUUID(), sent=new Set();
 const query=new URLSearchParams(location.search);
 const campaign={};
 for(const name of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_placement']){
  const value=query.get(name);if(value)campaign[name]=value.replace(/[\x00-\x1f\x7f]/g,'').slice(0,160);
 }
 let referrer='';try{referrer=new URL(document.referrer).hostname}catch{}
 function variant(){return document.body.dataset.variant|| (document.querySelector('.published-story')?'2':document.querySelector('#landing-cta')?'1':'portal')}
 const startedAt=Date.now();
 let visibleMs=0,lastTick=performance.now(),wasVisible=document.visibilityState==='visible';
 let interactions=0,maxScroll=0,jsErrors=0,resourceErrors=0;
 function tick(){const now=performance.now();if(wasVisible)visibleMs+=Math.min(now-lastTick,2000);lastTick=now;wasVisible=document.visibilityState==='visible'}
 setInterval(tick,1000);
 document.addEventListener('visibilitychange',tick);
 for(const name of ['pointerdown','keydown','touchstart'])document.addEventListener(name,e=>{if(e.isTrusted){interactions=Math.min(10000,interactions+1);report('engaged')}},{passive:true,capture:true});
 document.addEventListener('scroll',()=>{const available=document.documentElement.scrollHeight-innerHeight;if(available>0)maxScroll=Math.max(maxScroll,Math.min(100,Math.round(scrollY/available*100)));if(maxScroll>=10)report('scroll')},{passive:true});
 window.addEventListener('error',e=>{if(e.target instanceof Element)resourceErrors=Math.min(1000,resourceErrors+1);else jsErrors=Math.min(1000,jsErrors+1)},true);
 window.addEventListener('unhandledrejection',()=>{jsErrors=Math.min(1000,jsErrors+1)});
 function diagnostics(){
  tick();const n=performance.getEntriesByType('navigation')[0];
  return {telemetry_version:'audit-3',client_time:new Date().toISOString(),started_at:new Date(startedAt).toISOString(),
   webdriver:navigator.webdriver===true,language:(navigator.language||'').slice(0,40),
   visibility:document.visibilityState,elapsed_ms:Math.min(86400000,Date.now()-startedAt),visible_ms:Math.min(86400000,Math.round(visibleMs)),
   interactions,max_scroll:maxScroll,js_errors:jsErrors,resource_errors:resourceErrors,
   ttfb_ms:n?Math.round(n.responseStart):0,dom_ms:n?Math.round(n.domContentLoadedEventEnd):0,load_ms:n?Math.round(n.loadEventEnd):0};
 }
 function report(event,health){
  if(sent.has(event))return;sent.add(event);
  const payload=JSON.stringify({id:crypto.randomUUID(),load,event,path:location.pathname,variant:variant(),campaign,referrer,health,diagnostics:diagnostics()});
  async function send(retry){
   try{const r=await fetch('/api/traffic',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:payload,keepalive:true});if(!r.ok)throw Error();}
   catch{if(retry)setTimeout(()=>send(false),3000)}
  }
  send(true);
 }
 window.addEventListener('pagehide',()=>report('page_exit'));
 report('view');

 function startHealthCheck(){
  const started=Date.now();
  const root=document.querySelector('.published-story')||document.querySelector('.article-shell');
  if(!root)return;
  let comments=document.querySelector('#comment-section')?'pending':'na';
  let stop=false;
  // Read-only independent probe: confirms API availability, not that every comment rendered.
  if(comments==='pending'){
   fetch('/api/analytics/community',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({thread:'article-token2049-novex',operation:'list'}),signal:AbortSignal.timeout(8000)})
    .then(async r=>{if(!r.ok)throw Error();const v=await r.json();if(!Array.isArray(v.comments))throw Error();comments='ok'})
    .catch(()=>{comments='error'});
  }
  function visible(el){if(!el)return false;const style=getComputedStyle(el);const rect=el.getBoundingClientRect();return style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)!==0&&rect.width>0&&rect.height>0}
  function inspect(){
   if(stop)return;
   const title=root.querySelector('h1');
   const image=root.querySelector('img.material-cover, img.cover, .cover-figure img');
   const text=title&&title.textContent.trim().length>=10&&visible(title)?'ok':'pending';
   const styles=[...document.querySelectorAll('link[rel="stylesheet"]')];
   const css=styles.length&&styles.every(el=>!!el.sheet)?'ok':'pending';
   // Hidden or zero-size elements are not failed network requests.
   const age=Date.now()-started;
   const picture=!image?'pending':image.complete&&image.naturalWidth>0?(visible(image)?'ok':'pending'):image.complete&&!!image.currentSrc&&age>=1000?'error':'pending';
   const commentError=[...document.querySelectorAll('.comment-publish-status')].some(el=>el.textContent.includes('Не удалось загрузить комментарии'));
   const commentStatus=commentError?'error':comments;
   const elapsed=Date.now()-started;
   const health={text,css,image:picture,comments:commentStatus,elapsed};
   const coreReady=text==='ok'&&css==='ok'&&picture==='ok';
   if(coreReady&&commentStatus!=='pending'){
    stop=true;clearInterval(interval);
    // Observe at least two animation frames before declaring rendering readiness.
    requestAnimationFrame(()=>requestAnimationFrame(()=>report(commentStatus==='error'?'load_problem':'load_ready',health)));
   }else if(picture==='error'||commentStatus==='error'){
    stop=true;clearInterval(interval);report('load_problem',health);
   }else if(elapsed>=20000){
    stop=true;clearInterval(interval);report('load_unknown',health);
   }
  }
  const interval=setInterval(inspect,500);inspect();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startHealthCheck,{once:true});else startHealthCheck();

 let active=0,previous=Date.now();
 const timer=setInterval(()=>{const now=Date.now();if(document.visibilityState==='visible')active+=Math.min(now-previous,1100);previous=now;if(active>=20000){clearInterval(timer);report('active')}},1000);
 document.addEventListener('click',e=>{
  if(!(e.target instanceof Element))return;
  if(e.target.closest('#landing-cta,.header-action,.intro-action .button,.reading-card .button,#webinar a'))report('cta');
  const expand=e.target.closest('[data-article-toggle]');if(expand?.getAttribute('aria-expanded')==='false')report('expand');
  if(e.target.closest('.zero-header,.sidebar-promo,[data-novex-referral]'))report('novex');
 },true);
})();
