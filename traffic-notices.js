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
 function report(event,health){
  if(sent.has(event))return;sent.add(event);
  const payload=JSON.stringify({id:crypto.randomUUID(),load,event,path:location.pathname,variant:variant(),campaign,referrer,health});
  async function send(retry){
   try{const r=await fetch('/api/traffic',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:payload,keepalive:true});if(!r.ok)throw Error();}
   catch{if(retry)setTimeout(()=>send(false),3000)}
  }
  send(true);
 }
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
   const picture=!image?'pending':image.complete?(image.naturalWidth>0&&visible(image)?'ok':'error'):'pending';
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
