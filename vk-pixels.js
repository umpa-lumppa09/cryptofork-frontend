(() => {
  'use strict';
  if (window.__cryptoforkPixelsLoaded) return;
  window.__cryptoforkPixelsLoaded = true;
  const counters = {'cryptofork.net':'3826339','www.cryptofork.net':'3826339','cryptofork.club':'3826342','www.cryptofork.club':'3826342'};
  const counterId = counters[location.hostname.toLowerCase()];
  if (!counterId) return;
  window._tmr = window._tmr || [];
  window._tmr.push({id:counterId,type:'pageView',start:Date.now()});
  if (!document.getElementById('tmr-code')) {
    const script=document.createElement('script');
    script.id='tmr-code';script.async=true;script.src='https://top-fwz1.mail.ru/js/code.js';
    document.head.appendChild(script);
  }
  // Preserve domain isolation: .net has page views only; engagement belongs to .club.
  if (counterId !== '3826342') return;
  let goalSent=false;
  function goal() {
    if(goalSent)return;
    goalSent=true;
    window._tmr.push({type:'reachGoal',id:3826342,goal:'InformationMaterials'});
  }
  const webinar='#landing-cta,.header-action,.intro-action .button,.reading-card .button,#webinar a';
  const banners='.zero-header,.sidebar-promo,[data-novex-referral],.novex-referral';
  document.addEventListener('click',event=>{
    if(!(event.target instanceof Element))return;
    const expand=event.target.closest('[data-article-toggle]');
    if(expand && expand.getAttribute('aria-expanded')==='false'){goal();return;}
    const cta=event.target.closest(webinar);
    if(cta){
      // Keep the source document alive for the asynchronous pixel request.
      const link=cta.matches('a[href]')?cta:cta.closest('a[href]');
      if(link && /^https:\/\/t\.me\//i.test(link.href)){
        link.target='_blank';
        link.rel=[...new Set((link.rel+' noopener').trim().split(/\s+/))].join(' ');
      }
      goal();return;
    }
    if(event.target.closest(banners))goal();
  },true);
  // Count exposure of seven distinct comment texts, not reaching the section.
  // Reading cannot be inferred with certainty from viewport exposure.
  const seen=new Set(),tracked=new Map();
  let observer,mutations,lastTick=Date.now();
  function stop(){clearInterval(timer);observer?.disconnect();mutations?.disconnect();}
  if(!('IntersectionObserver' in window))return;
  observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const state=tracked.get(entry.target);if(!state)continue;
      state.visible=entry.isIntersecting&&entry.intersectionRatio>=0.5;
      if(!state.visible)state.ms=0;
    }
  },{threshold:[0,0.5,1]});
  function scan(){
    for(const [element] of tracked){
      if(!element.isConnected){observer.unobserve(element);tracked.delete(element);}
    }
    for(const comment of document.querySelectorAll('#comments [data-comment-id],#comment-section [data-comment-id]')){
      const id=comment.getAttribute('data-comment-id');
      const text=comment.querySelector(':scope > p.preserve-lines');
      if(!id||seen.has(id)||!text||!text.textContent.trim()||tracked.has(text))continue;
      tracked.set(text,{id,ms:0,visible:false});observer.observe(text);
    }
  }
  document.addEventListener('visibilitychange',()=>{
    lastTick=Date.now();for(const state of tracked.values())state.ms=0;
  });
  mutations=new MutationObserver(scan);
  mutations.observe(document.documentElement,{childList:true,subtree:true});scan();
  const timer=setInterval(()=>{
    if(goalSent){stop();return;}
    const now=Date.now(),delta=now-lastTick;lastTick=now;
    for(const [element,state] of tracked){
      const style=getComputedStyle(element);
      if(document.visibilityState!=='visible'||!state.visible||!element.isConnected||delta>1000||style.visibility==='hidden'||Number(style.opacity)===0){state.ms=0;continue;}
      state.ms+=Math.max(0,delta);
      if(state.ms>=2000)seen.add(state.id);
    }
    if(seen.size>=7){goal();stop();}
  },250);
})();
