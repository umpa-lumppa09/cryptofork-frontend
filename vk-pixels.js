(() => {
  'use strict';

  if (window.__cryptoforkPixelsLoaded) return;
  window.__cryptoforkPixelsLoaded = true;

  const counters = {
    'cryptofork.net': '3826339',
    'www.cryptofork.net': '3826339',
    'cryptofork.club': '3826342',
    'www.cryptofork.club': '3826342'
  };

  const counterId = counters[location.hostname.toLowerCase()];
  if (!counterId) return;

  window._tmr = window._tmr || [];

  window._tmr.push({
    id: counterId,
    type: 'pageView',
    start: Date.now()
  });

  if (!document.getElementById('tmr-code')) {
    const script = document.createElement('script');
    script.id = 'tmr-code';
    script.async = true;
    script.src = 'https://top-fwz1.mail.ru/js/code.js';
    document.head.appendChild(script);
  }

  // Цель по клику отправляется только на cryptofork.club.
  if (counterId !== '3826342') return;

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;

    const button = event.target.closest(
      '#landing-cta, [data-article-toggle]'
    );

    if (!button) return;

    // «Свернуть» не считается повторным открытием статьи.
    if (
      button.matches('[data-article-toggle]') &&
      button.getAttribute('aria-expanded') !== 'false'
    ) return;

    window._tmr.push({
      type: 'reachGoal',
      id: 3826342,
      goal: 'InformationMaterials'
    });
  }, true);
})();
